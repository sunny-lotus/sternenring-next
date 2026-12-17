/* メニューの案内役のライオン（2026-11-30 DEV-LION-MENU-GUIDE：サニー「このライオンがチュートリアルしてくれる。メニューの分からないところを教える」）。
   2026-11-30 サニー「ライオンでこんな感じに」（カーソルを合わせた項目のそばに小さな案内役が出て、その項目を短く説明する形）：
   ・右上の顔（コントローラーは Y、キーは H）で「案内」を入れる／切る。入っているあいだ、小さなライオンと吹き出しが、
     いまカーソルを合わせている項目（マウスなら乗せた項目、タッチなら押した項目）のそばへついてくる。項目はふつうに押せる（案内は押すじゃまをしない）。
   ・合わせている項目が無いとき・説明の無い項目のときは、いま開いているページの説明を右上に出す。
   ・保存データは使わない（開くたびに切れた状態から）。説明の文は Claude の試作（provisional）。案内として話すだけで、物語の中で話すかどうかは決めていない。
   ・フィールドのメニュー（body.field-page）だけ。絵は assets/ui/guide/（tools/make-lion-guide.py。美術室の v02 を切り出しただけ） */
(function () {
  if (!document.body.classList.contains('field-page')) return;
  var title = document.getElementById('title'); if (!title) return;
  /* ページの説明（合わせている項目が無いとき。札に合わせたときは、その札のページの説明） */
  var PAGE = {
    menu: 'メニューだよ。右の札でページがひらくよ。仲間を押すと、その人の様子だよ。',
    status: '仲間のくわしい様子だよ。HPは体力、MPは技に使う力だよ。',
    formation: '隊列だよ。戦いに出る人と、控えの人を決める所だよ。',
    items: '持ち物だよ。持っている道具が、ここに並ぶよ。',
    book: '技の書だよ。星をたどると、新しい技をおぼえられるよ。',
    quest: '手記だよ。金の羽根ペンは物語の本すじ、白い羽根ペンは寄り道だよ。',
    map: '町の地図だよ。金の枠が、いまいる所。絵を押すと大きく見えるよ。',
    settings: '設定だよ。音や画面の見え方を変えられるよ。',
    help: '遊び方だよ。動かし方を忘れたら、ここを見てね。'
  };
  var BTAB = { common: '魔法の星のツリーだよ。星を押すと、くわしく見られるよ。', unique: 'その人だけが使える技だよ。', link: '仲間と力を合わせる技だよ。', passive: 'つけておくと、いつも効く力だよ。' };
  var SIDE = { detail: '選んだ星のくわしい説明だよ。', focus: 'どの柱を重点的に育てるか、選ぶ所だよ。', shop: '本を買うと、柱の上限が上がるよ。', list: '技を一覧で見るよ。', bond: '仲間との親密度だよ。' };
  /** その項目の説明（無ければ null） */
  function helpFor(el) {
    if (!el || !el.getAttribute) return null;
    var h = el.getAttribute('data-help'); if (h) return h;
    if (el.id === 'lionBtn') return 'もう一度押すと、案内をおわるよ。';
    var pg = el.getAttribute('data-page'), lo = el.getAttribute('data-lo'), id = el.getAttribute('data-id'), txt = el.textContent || '';
    if (el.hasAttribute('data-back')) return '前のページへもどるよ。';
    if (el.classList.contains('rcmd') && PAGE[pg]) return PAGE[pg];
    if (el.classList.contains('rpm')) return 'この仲間のくわしい様子を見るよ。隊列も、そこから変えられるよ。';
    if (el.classList.contains('node') && el.hasAttribute('data-tip')) return '押すと、右の欄にくわしい説明が出るよ。';
    if (el.classList.contains('tm-cell')) { var nm = (el.getAttribute('aria-label') || '').replace(/を大きく見る$/, ''); return (nm ? nm + 'だよ。' : '') + '押すと大きく見えて、行った所ならそこへ行けるよ。'; }
    if (lo === 'who') return 'この人の技の書を見るよ。';
    /* 技の書の札の一覧（その人の技・パッシブ）と、その中のボタン */
    if (lo === 'tog') return /外す/.test(txt) ? 'このパッシブを外すよ。コストが空くよ。' : 'このパッシブを付けるよ。コストの分だけ付けられるよ。';
    if (lo === 'tpl') return 'おすすめの組み合わせを、まとめて付けるよ。';
    if (lo === 'treg' || el.hasAttribute('data-treg')) return (txt || 'その地方') + 'の地図に切りかえるよ。';
    if (lo === 'btab' && BTAB[id]) return BTAB[id];
    if ((lo === 'side' || lo === 'lside') && SIDE[id]) return SIDE[id];
    if (lo === 'rot') return 'ツリーを回して、うしろの柱を見るよ。';
    if (lo === 'zoom') return 'ツリーを大きく・小さくするよ。';
    if (lo === 'wide') return 'ツリーの枠を広げるよ。もう一度で、もとの幅だよ。';
    if (lo === 'view') return '立体と平面の見え方を切りかえるよ。';
    if (pg === 'formation') return '隊列を変える所へ行くよ。';
    if (pg === 'help') return '遊び方を読むよ。';
    if (/本棚/.test(txt)) return '本棚だよ。短編やミステリーページを、ここから開けるよ。';
    if (/会話の記録/.test(txt)) return 'これまでの会話を読み返せるよ。';
    return null;
  }
  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'lionBtn'; btn.setAttribute('aria-label', 'ライオンの案内'); btn.setAttribute('aria-pressed', 'false');
  btn.innerHTML = '<img src="../assets/ui/guide/lion_face.webp" alt=""><span>おしえて</span>';
  document.body.appendChild(btn);
  var tip = document.createElement('div'); tip.id = 'lionTip'; tip.hidden = true; tip.setAttribute('role', 'status'); tip.setAttribute('aria-live', 'polite');
  tip.innerHTML = '<img src="../assets/ui/guide/lion_face.webp" alt=""><p></p>'; /* 小さな顔だけ（2026-11-30 サニー「ライオンが小さく顔だけ出てきて吹き出しで教えてくれる感じ」） */
  document.body.appendChild(tip);
  var on = false, hover = null, raf = 0;
  function page() { return title.getAttribute('data-page') || ''; }
  /** いまのページの説明。持ち物のページが店になっているときは店の説明（2026-11-30 町の店） */
  function pageText() { var p = page(); if (p === 'items') { var hd = document.querySelector('#pg-items .mhead h2'); if (hd && hd.textContent !== '持ち物') return '店だよ。お金で買えるよ。素材で作るのは、メニューの持ち物でできるよ。'; } return PAGE[p] || null; }
  function visible(el) { if (!el || !document.contains(el)) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  /** いま合わせている項目：キー・コントローラーならカーソル（.focus）、それ以外は最後に乗せた・押した項目 */
  function target() {
    var f = document.body.classList.contains('kbd') ? document.querySelector('#title .focus') : null;
    if (f && visible(f)) return f;
    return visible(hover) ? hover : null;
  }
  function place() {
    raf = 0; if (!on) return;
    var el = target(), own = el ? helpFor(el) : null, text = own || pageText();
    if (!text) { tip.hidden = true; return; }
    if (!own) el = null; /* 説明の無い項目では、ページの説明を右上に */
    var p = tip.querySelector('p'); if (p.textContent !== text) p.textContent = text; tip.hidden = false;
    /* スマホ横の頁の説明は、ライオンのボタンの左どなり。まん中の「閉じる」（フィールドの側のボタン）にかからない幅にして、顔は出さない（すぐ横にある）（2026-12-09 自動改善：「閉じる」に重なって、はじめの字が読めなかった） */
    var side = !el && (window.innerHeight <= 480 || (window.innerWidth >= 1100 && document.getElementById('title').getAttribute('data-page') === 'menu')) /* 広い画面の入口：真下に出すと「持ち物」の札にかぶった（779-812） */, close = null; if (side) try { close = window.parent !== window && window.parent.document.getElementById('battle-back'); } catch (e) { close = null; }
    tip.classList.toggle('side', side); tip.style.maxWidth = close ? Math.max(180, btn.getBoundingClientRect().left - close.getBoundingClientRect().right - 12) + 'px' : '';
    var vw = window.innerWidth, vh = window.innerHeight, w = tip.offsetWidth, h = tip.offsetHeight, x, y, below = false;
    if (el) {
      var r = el.getBoundingClientRect();
      x = r.left + Math.min(r.width * 0.3, 60) - 30; y = r.top - h + 6;
      if (y < 4) { y = r.bottom - 6; below = true; }
      if (y + h > vh - 4) y = Math.max(4, vh - h - 4);
    } else { var b = btn.getBoundingClientRect(); if (side) { x = b.left - w - 6; y = b.top - 2; } else { x = b.right - w; y = b.bottom + 6; below = true; } } /* 頁の説明：スマホ横では「おしえて」の真下に右の札（持ち物など）が並ぶので、左どなりに出す（2026-12-03） */
    x = Math.max(4, Math.min(vw - w - 4, x));
    tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px'; if (tip.classList.contains('below') !== below) tip.classList.toggle('below', below);
  }
  function queue() { if (on && !raf) raf = requestAnimationFrame(place); }
  function set(v) {
    on = !!v; btn.classList.toggle('on', on); document.body.classList.toggle('lion-on', on); /* スマホ横では頁の中身を吹き出しの下へずらす（index.html） */ btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.querySelector('span').textContent = on ? 'おわる' : 'おしえて';
    if (on) queue(); else tip.hidden = true;
  }
  function sync() { btn.hidden = !PAGE[page()]; if (btn.hidden && on) set(false); hover = null; queue(); }
  btn.addEventListener('click', function (e) { e.stopPropagation(); set(!on); });
  var PICK = '[data-nav], [data-help], .tm-cell, .bk-grid .node[data-tip]';
  document.addEventListener('pointerover', function (e) { if (!on || !e.target.closest) return; var t = e.target.closest(PICK); if (t && t !== hover) { hover = t; queue(); } }, true);
  document.addEventListener('pointerdown', function (e) { if (!on || !e.target.closest) return; var t = e.target.closest(PICK); if (t) { hover = t; queue(); } }, true);
  window.addEventListener('resize', queue);
  document.addEventListener('scroll', queue, true);
  /* カーソル（.focus）が動いたとき・ページの中身が描き直されたとき・ページが変わったとき */
  var lastPage = page();
  new MutationObserver(function () { var p = page(); if (p !== lastPage) { lastPage = p; sync(); } else queue(); })
    .observe(title, { attributes: true, attributeFilter: ['class', 'data-page'], subtree: true, childList: true });
  new MutationObserver(queue).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
