// 技の書の3Dツリー（2026-11-21 手元の試作）。
// 四本の光の柱＝四つの体系（構築・循環・観測・干渉）。高さ＝初級・中級・上級。（はじめは角柱。2026-11-28 サニー「角柱じゃなくてもいい」で光の柱に）
// 淡いガラスの筒と金の輪＝本で上がった上限、光＝たまった経験値。光が星の高さを超えると覚える。
// 柱のあいだ・まん中に浮かぶ星は、関わる柱すべての色がその高さを超えると覚える（2〜4つの体系の組み合わせ）。
// ドラッグで回す・2本指やホイールでズーム・柱を押すとその柱に寄る。外部ライブラリは使わず、canvasで描く。
var SR = window.SR || (window.SR = {});

SR.tree3d = (function () {
  var yaw = -0.6, pitch = 0.3, zoom = 1, camX = 0, camZ = 0, camY = 1.9, focusSys = null, aim = null;
  var hoverOn = false, hoverId = null;
  var labSt = {};   // 星の名前ごとの、出ている度合い（0〜1）と、ずらした量。回している間に名前がちらつかないよう、ふわっと出し入れする（2026-12-04）
  // 画面の上でのずらし（ズームしたい所に寄せる。2026-11-29 サニー「ズームする時見たい場所をズームしたい」）
  var panX = 0, panY = 0;
  var lastTap = { t: 0, x: 0, y: 0 }, cv = null, ctx = null, model = null, raf = 0, idleUntil = 0, drag = null, onPick = null, W = 0, H = 0, dpr = 1, pts = {}, pinch = null;
  // 前に見たときから新しく覚えた技は、インクの線が引かれてから星に金が灯る（2026-11-27 昼の案6・provisional）。見たことのある技はこの端末に覚えておく
  var INK_MS = 750, INK_WAIT = 450, ink = {};
  function inkSeen(m) {
    if (!m.key) return;
    var all = {}; try { all = JSON.parse(localStorage.getItem('sr-tree-seen-v1') || '{}') || {}; } catch (e) {}
    var got = m.nodes.filter(function (n) { return n.state === 'got'; }).map(function (n) { return n.id; });
    var before = all[m.key], now = Date.now();
    if (before && !document.body.classList.contains('calm-motion')) got.forEach(function (id, i) { if (before.indexOf(id) < 0 && !ink[m.key + '|' + id]) ink[m.key + '|' + id] = now + INK_WAIT + i * 220; });   // はじめて見る木は、全部をいっぺんに光らせない
    all[m.key] = got; try { localStorage.setItem('sr-tree-seen-v1', JSON.stringify(all)); } catch (e) {}
  }
  function inkP(id) { var s = model && model.key ? ink[model.key + '|' + id] : 0; if (!s) return 2; var p = (Date.now() - s) / (window.SR_INK_MS || INK_MS); if (p > 2.2) { delete ink[model.key + '|' + id]; return 2; } return p; }   // 0〜1：線を引いている、1〜2：星が灯って輪が広がる
  var D = 2.3, PW = 0.3, U = 1.05, TOP = 3 * U + 0.15;   // U：一段（初級・中級・上級）の高さ
  // 柱の位置（正方形の四隅）。となりどうし：構築-循環-観測-干渉-構築
  var PIL = { 構築: [-D, -D], 循環: [D, -D], 観測: [D, D], 干渉: [-D, D] };
  var COL = { 構築: [232, 195, 114], 循環: [110, 210, 200], 観測: [150, 160, 255], 干渉: [235, 120, 120] };
  var CORNER = [[-D, -D], [D, -D], [D, D], [-D, D]];
  function SL() { return (model && model.pillars) || SR.baseSystems; }
  function P(s) { var i = SL().indexOf(s); return i >= 0 ? CORNER[i] : (PIL[s] || [0, 0]); }
  function C(s) { return (model && model.colors && model.colors[s]) || COL[s] || [232, 195, 114]; }

  function proj(x, y, z) {
    x -= camX; z -= camZ;   // 見ている中心（柱に寄るとき動く）
    var cy = Math.cos(yaw), sy = Math.sin(yaw), x1 = x * cy - z * sy, z1 = x * sy + z * cy;
    var yc = y - camY, cp = Math.cos(pitch), sp = Math.sin(pitch), y2 = yc * cp + z1 * sp, z2 = -yc * sp + z1 * cp;   // 上から見下ろす：奥ほど画面の上・小さく
    var f = 16, s = Math.min(W * 0.7, H * 1.2) * 0.11 * zoom * f / (f + z2);
    return { x: W / 2 + x1 * s + panX, y: H * 0.42 - y2 * s + panY, z: z2, s: s };
  }
  function topH() { return (model && model.top) || 3; }   // いま見せる高さの上限（序盤は1、中盤は2、終盤は3）
  function Y(h) { var v = SR.visH ? SR.visH(h) / SR.visH(topH()) : h / topH(); return v * 3 * U; }   // 高さ（段）→ 見た目の高さ。いまの時期の上限が、いちばん上に来るように引き伸ばす（2026-11-30 サニー「序盤の上限が上に来るように引き伸ばす」）   // 高さ（段）→ 見た目の高さ。段の長さは経験値に比例
  function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  // 星の3D位置
  function layout(m) {
    var pos = {};
    SL().forEach(function (s) {
      var p = P(s), out = Math.atan2(p[1], p[0]);   // 外向き
      [1, 2, 3].forEach(function (t) {
        var col = m.nodes.filter(function (n) { return n.sys === s && n.tier === t && !n.combo; });
        col.forEach(function (n, i) {
          var spread = col.length > 1 ? (i - (col.length - 1) / 2) * 0.95 : 0, a = out + spread, r = PW + 0.3;
          pos[n.id] = [p[0] + Math.cos(a) * r, Y(n.h), p[1] + Math.sin(a) * r];
        });
      });
    });
    m.nodes.forEach(function (n) {
      if (!n.combo) return;
      var mx = 0, mz = 0; n.combo.forEach(function (s) { mx += P(s)[0]; mz += P(s)[1]; });
      mx /= n.combo.length; mz /= n.combo.length;
      var sc = n.combo.length === 2 ? 1.08 : 1;
      pos[n.id] = [mx * sc, Y(n.h), mz * sc];   // 関わる柱のまん中に置く
    });
    return pos;
  }

  // 本の中の宇宙（フィールドのメニューの紙のページ。サニー「技の書は本の中に宇宙が有るイメージ」2026-11-28・provisional）
  // 星雲と天の川は絵にして持っておき（大きさが変わったときだけ描き直す）、手前の星くずだけ回すと少しずれて奥行きが出る
  // 「メニューの動き：少なく」（設定）か、端末の「視差効果を減らす」：ひとりでに回る・星くずのまたたき・光の柱のゆらぎ・選んだ星の輪をとめる（時計を止めて、止まった絵で描く。選んだ／覚えていないなどの見分けは止まっていても読める）。指で回す・つまむのは、そのまま（2026-11-29 ChatGPT キュー案6）
  function calm() { return document.body.classList.contains('calm-motion') || !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function clock() { return calm() ? 0 : Date.now(); }
  var sky = null, skyKey = '', dust = null;
  // 美術室の水彩の宇宙（ART-SKILLBOOK-COSMOS-20261129-BG-v01・provisional）。横はつながる絵なので、回すと横へゆっくり流す。届くまで・読めないときはプログラムの星雲
  var ART = { img: null, ok: false };
  function art() {
    if (!ART.img) { ART.img = new Image(); ART.img.onload = function () { ART.ok = true; skyKey = ''; }; ART.img.src = 'img/skillbook_cosmos_bg_v01.webp?v=1'; }
    return ART.ok;
  }
  function rnd(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function buildSky() {
    var hasArt = art(), key = W + 'x' + H + '@' + dpr + (hasArt ? 'a' : ''); if (sky && skyKey === key) return; skyKey = key;
    sky = document.createElement('canvas'); sky.width = Math.max(1, Math.round(W * dpr)); sky.height = Math.max(1, Math.round(H * dpr));
    var c = sky.getContext('2d'), R = rnd(7331), i; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!hasArt) {
    var g = c.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.5, Math.max(W, H) * 0.75);
    g.addColorStop(0, '#16194a'); g.addColorStop(0.55, '#0a0c26'); g.addColorStop(1, '#030410');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 星雲：四つの体系の色が、遠くでうすくにじむ
    var neb = [[0.2, 0.3, [232, 195, 114]], [0.8, 0.25, [110, 210, 200]], [0.78, 0.78, [150, 160, 255]], [0.18, 0.75, [235, 120, 120]], [0.5, 0.5, [150, 110, 210]]];
    c.globalCompositeOperation = 'lighter';
    neb.forEach(function (n) {
      for (var k = 0; k < 4; k++) {
        var x = W * (n[0] + (R() - 0.5) * 0.2), y = H * (n[1] + (R() - 0.5) * 0.2), r = Math.max(W, H) * (0.12 + R() * 0.16);
        var ng = c.createRadialGradient(x, y, 0, x, y, r); ng.addColorStop(0, rgba(n[2], 0.075)); ng.addColorStop(1, rgba(n[2], 0));
        c.fillStyle = ng; c.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    // 天の川：ななめの帯に、細かい星がたくさん
    c.save(); c.translate(W / 2, H / 2); c.rotate(-0.42);
    var L = Math.hypot(W, H), bw = Math.min(W, H) * 0.22;
    var bg = c.createLinearGradient(0, -bw, 0, bw); bg.addColorStop(0, 'rgba(190,200,255,0)'); bg.addColorStop(0.5, 'rgba(190,200,255,.07)'); bg.addColorStop(1, 'rgba(190,200,255,0)');
    c.fillStyle = bg; c.fillRect(-L / 2, -bw, L, bw * 2);
    for (i = 0; i < 520; i++) { var u = (R() - 0.5) * L, v = (R() + R() + R() - 1.5) * bw * 0.8, a = 0.15 + R() * 0.45; c.fillStyle = 'rgba(225,230,255,' + a.toFixed(2) + ')'; c.fillRect(u, v, R() < 0.9 ? 0.7 : 1.3, R() < 0.9 ? 0.7 : 1.3); }
    c.restore();
    c.globalCompositeOperation = 'source-over';
    }
    // 遠い星（動かない）
    for (i = 0; i < 160; i++) { c.fillStyle = 'rgba(220,225,255,' + (0.2 + R() * 0.5).toFixed(2) + ')'; c.fillRect(R() * W, R() * H, 0.8, 0.8); }
    // 手前の星くず（回すとずれる）。z が大きいほど近い
    R = rnd(901); dust = [];
    for (i = 0; i < 70; i++) dust.push({ x: R(), y: R(), z: 0.3 + R() * 0.7, r: 0.6 + R() * 1.1, ph: R() * 6.28, warm: R() < 0.25 });
  }
  function cosmos() {
    buildSky();
    if (ART.ok) {   // 水彩の宇宙を、窓の高さに合わせて横に並べる。手前の星くずより遠いので、ずれはもっと小さく
      var th = H, tw = th * ART.img.width / ART.img.height, off = ((-yaw * W * 0.025) % tw + tw) % tw;
      for (var x0 = -off; x0 < W; x0 += tw) ctx.drawImage(ART.img, x0, 0, tw, th);
    }
    ctx.drawImage(sky, 0, 0, W, H);
    var t = clock() / 1000, sh = -yaw * W * 0.06, sv = (pitch - 0.3) * H * 0.12;
    dust.forEach(function (d) {
      var x = ((d.x * W + sh * d.z) % W + W) % W, y = ((d.y * H + sv * d.z) % H + H) % H, a = 0.45 + 0.35 * Math.sin(t * (0.6 + d.z) + d.ph);
      ctx.fillStyle = d.warm ? 'rgba(255,226,170,' + a.toFixed(2) + ')' : 'rgba(230,236,255,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x, y, d.r * d.z, 0, Math.PI * 2); ctx.fill();
      if (d.r > 1.4 && d.z > 0.8) { ctx.fillStyle = 'rgba(230,236,255,' + (a * 0.35).toFixed(2) + ')'; ctx.fillRect(x - 3, y - 0.3, 6, 0.6); ctx.fillRect(x - 0.3, y - 3, 0.6, 6); }   // 明るい星には小さな十字の光
    });
  }

  // 点線を、星くずの粒の列に（サニー「点線 技の書 おしゃれにしたい」2026-11-28・provisional）
  // 丸い粒（長さ0の破線＋丸い端）。flow>0 なら粒が線にそって流れる（次に覚えられる技へ、光が向かう）
  function dots(pts, col, w, gap, flow) {
    ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([0, gap]); ctx.lineWidth = w; ctx.strokeStyle = col;
    if (flow) ctx.lineDashOffset = -(clock() / 1000 * flow) % gap;
    ctx.beginPath(); pts.forEach(function (q, i) { i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); ctx.stroke(); ctx.restore();
  }
  function draw() {
    if (!cv || !model) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    cosmos();   // 戦闘の画面の技の書も、同じ本の中の宇宙に（2026-11-29 自動改善。前は紺のグラデーションだけ）
    var pos = model.pos, items = [], baseRects = [];   // baseRects：柱の台座の名前の場所（星の名前がその上に重ならないように）
    // 台座の円
    ctx.strokeStyle = 'rgba(232,195,114,.25)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var i = 0; i <= 48; i++) { var a = i / 48 * Math.PI * 2, q = proj(Math.cos(a) * 3.8, 0, Math.sin(a) * 3.8); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
    ctx.stroke();
    // 段の高さの目印
    // 段の高さ：星の粒の、ゆっくり回る軌道の輪（初級・中級・上級）
    [1, 2, 3].filter(function (t) { return t <= topH(); }).forEach(function (t) {
      var R = D * 1.32 * Math.SQRT2, rot = clock() / 1000 * 0.05 * (t % 2 ? 1 : -1), pp = [];
      for (var i = 0; i <= 72; i++) { var a = rot + i / 72 * Math.PI * 2; pp.push(proj(Math.cos(a) * R, Y(t), Math.sin(a) * R)); }
      dots(pp, 'rgba(232,195,114,' + (0.16 + t * 0.06) + ')', 1.6, 7, 0);
    });
    // 柱
    SL().forEach(function (s) {
      // 柱＝星の光の柱（サニー「柱も別に、角柱じゃなくてもいい」2026-11-28・provisional）
      // 足もとに小さな渦の星雲、たまった経験値＝光の柱（中を星の粒がのぼる）、本で上がった上限＝細い輪と淡い筒、その上＝点の線
      var p = P(s), c = C(s);
      var capH = Y(model.cap[s] || 0), fillH = Y(model.fill[s] || 0), hot = focusSys === s;
      var mid = proj(p[0], Math.max(fillH, capH) / 2, p[1]);
      function ring(y, rr) { var out = []; for (var i = 0; i <= 28; i++) { var a = i / 28 * Math.PI * 2; out.push(proj(p[0] + Math.cos(a) * rr, y, p[1] + Math.sin(a) * rr)); } return out; }
      function path(pts) { ctx.beginPath(); pts.forEach(function (q, i) { i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }); }
      function band(y0, y1, w, fill) {   // 縦の光の帯：まん中が明るく、ふちへ消える
        var a = proj(p[0], y0, p[1]), b = proj(p[0], y1, p[1]), ww = PW * w * (a.s + b.s) / 2;
        var g = ctx.createLinearGradient(a.x - ww, 0, a.x + ww, 0);
        fill.forEach(function (st) { g.addColorStop(st[0], st[1]); });
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a.x - PW * w * a.s, a.y); ctx.lineTo(b.x - PW * w * b.s, b.y); ctx.lineTo(b.x + PW * w * b.s, b.y); ctx.lineTo(a.x + PW * w * a.s, a.y); ctx.closePath(); ctx.fill();
      }
      // 足もとの渦（柱や星より奥に描く）
      var foot = proj(p[0], 0, p[1]);
      items.push({ z: foot.z + 1.2, fn: function () {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        [2.6, 1.8, 1.1].forEach(function (k, i) { path(ring(0, PW * k)); ctx.fillStyle = rgba(c, 0.05 + i * 0.04); ctx.fill(); });
        var t = clock() / 1000;
        for (var i = 0; i < 3; i++) {   // ゆっくり回る、渦の腕
          ctx.beginPath();
          for (var j = 0; j <= 20; j++) { var u = j / 20, a = t * 0.4 + i * 2.09 + u * 2.4, rr = PW * (0.5 + u * 2), q = proj(p[0] + Math.cos(a) * rr, 0, p[1] + Math.sin(a) * rr); j ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
          ctx.strokeStyle = rgba(c, 0.28); ctx.lineWidth = 1.2; ctx.stroke();
        }
        ctx.restore();
      } });
      items.push({ z: mid.z + 0.6, fn: function () {
        ctx.save();
        // 上限より上：まだ本で開いていない高さ。点の線だけ
        if (TOP > capH) { var g0 = proj(p[0], capH, p[1]), g1 = proj(p[0], TOP, p[1]); dots([g0, g1], rgba(c, .4), 1.8, 6, 3); }
        // 本で開いた高さ：淡いガラスの筒
        if (capH > fillH) { band(fillH, capH, 0.9, [[0, 'rgba(210,225,255,0)'], [0.5, 'rgba(210,225,255,' + (hot ? .16 : .09) + ')'], [1, 'rgba(210,225,255,0)']]);
          [-1, 1].forEach(function (sd) { var a = proj(p[0], fillH, p[1]), b = proj(p[0], capH, p[1]); ctx.strokeStyle = 'rgba(210,225,255,' + (hot ? .55 : .3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x + sd * PW * .9 * a.s, a.y); ctx.lineTo(b.x + sd * PW * .9 * b.s, b.y); ctx.stroke(); }); }
        // たまった経験値：光の柱
        if (fillH > 0) {
          ctx.globalCompositeOperation = 'lighter';
          band(0, fillH, 1.6, [[0, rgba(c, 0)], [0.5, rgba(c, .22)], [1, rgba(c, 0)]]);   // 外の光
          band(0, fillH, 0.75, [[0, rgba(c, 0)], [0.3, rgba(c, .55)], [0.5, 'rgba(255,250,235,.6)'], [0.7, rgba(c, .55)], [1, rgba(c, 0)]]);   // 芯
          var t = clock() / 1000;
          for (var i = 0; i < 10; i++) {   // のぼる星の粒
            var u = ((t * 0.18 + i * 0.137) % 1), a = i * 2.4 + t * 0.7, rr = PW * 0.55, q = proj(p[0] + Math.cos(a) * rr, fillH * u, p[1] + Math.sin(a) * rr);
            ctx.fillStyle = 'rgba(255,250,230,' + (0.9 * Math.sin(u * Math.PI)).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.8, q.s * 0.012), 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalCompositeOperation = 'source-over';
          path(ring(fillH, PW * 0.75)); ctx.strokeStyle = rgba(c, .95); ctx.lineWidth = 1.4; ctx.stroke();   // 光の面
        }
        // 本の上限の輪（金）
        path(ring(capH, PW * 0.95)); ctx.strokeStyle = '#f2d48a'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
      } });
      // 台座の名前
      var base = proj(p[0] * 1.25, -0.05, p[1] * 1.25);
      items.push({ z: base.z - 5, fn: function () {
        var fs2 = Math.max(10, Math.min(18, base.s * 0.12)), by = Math.min(base.y, H - 28 - fs2 * 0.3 - 4);   // 手前の柱の名前と数が、窓の下で切れないよう持ち上げる（狭い画面でフレアが切れていた。2026-12-04）
        ctx.font = '700 ' + Math.max(12, Math.min(26, base.s * 0.17)) + 'px "Shippori Mincho B1", serif'; ctx.textAlign = 'center';
        var bl = (model.label ? model.label[s] : s) + (model.fav === s ? '（得意）' : ''), bw = ctx.measureText(bl).width, bf = Math.max(12, Math.min(26, base.s * 0.17));
        baseRects.push({ l: base.x - bw / 2 - 2, r: base.x + bw / 2 + 2, t: by + 14 - bf, b: by + 31 });
        ctx.fillStyle = rgba(c, .95); ctx.fillText(bl, base.x, by + 14);
        ctx.font = fs2 + 'px sans-serif'; ctx.fillStyle = '#b9bfe0'; ctx.fillText(model.count[s], base.x, by + 28);
      } });
    });
    // 線：前の技→次の技、組み合わせの星へは柱から光の線
    model.nodes.forEach(function (n) {
      var b = pos[n.id], froms = n.req.map(function (r) { return { p: pos[r], lit: model.state[r] === 'got' && n.state === 'got' }; });
      if (n.combo) n.combo.forEach(function (s) { froms.push({ p: [P(s)[0], Y(n.h), P(s)[1]], lit: (model.fill[s] || 0) >= n.h, beam: true }); });
      if (!froms.length) froms.push({ p: [P(n.sys)[0], 0, P(n.sys)[1]], lit: n.state === 'got' });
      froms.forEach(function (fr) {
        if (!fr.p) return;
        var qa = proj(fr.p[0], fr.p[1], fr.p[2]), qb = proj(b[0], b[1], b[2]), lit = fr.lit;
        var ip = lit ? inkP(n.id) : 2;
        items.push({ z: (qa.z + qb.z) / 2 + 0.05, fn: function () {
          ctx.strokeStyle = lit ? 'rgba(242,212,138,.95)' : fr.beam ? 'rgba(143,224,208,.35)' : 'rgba(120,126,170,.45)'; ctx.lineWidth = lit ? 2.2 : 1.2;
          if (ip < 1) {   // インクの線：まだの点線の上に、先から少しずつ金の線をのばす。先にしずくの光
            dots([qa, qb], 'rgba(170,178,230,.5)', 1.8, 6, 0);
            if (ip > 0) { var e = 1 - Math.pow(1 - ip, 2), ex = qa.x + (qb.x - qa.x) * e, ey = qa.y + (qb.y - qa.y) * e;
              ctx.strokeStyle = 'rgba(242,212,138,.95)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(ex, ey); ctx.stroke();
              ctx.save(); ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 12; ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(ex, ey, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
            return;
          }
          if (lit) { ctx.beginPath(); ctx.moveTo(qa.x, qa.y); ctx.lineTo(qb.x, qb.y); ctx.stroke(); return; }
          // まだの線：星くずの粒。次に覚えられる技へは、明るい粒が流れていく
          var nx = n.state === 'can';
          if (nx) { ctx.save(); ctx.shadowColor = fr.beam ? '#8fe0d0' : '#ffe9a8'; ctx.shadowBlur = 6; dots([qa, qb], fr.beam ? 'rgba(160,236,222,.9)' : 'rgba(255,236,190,.9)', 2.4, 9, 10); ctx.restore(); }
          else dots([qa, qb], fr.beam ? 'rgba(143,224,208,.38)' : 'rgba(170,178,230,.42)', 1.7, 6, 0);
        } });
      });
    });
    // 星
    model.hits = []; var labels = [];   // 星の名前は最後にまとめて書く（重なったら、手前・覚えた星を優先し、ほかは少しずらすか薄くする）
    model.nodes.forEach(function (n) {
      var p = pos[n.id], q = proj(p[0], p[1], p[2]);
      model.hits.push({ id: n.id, x: q.x, y: q.y, z: q.z, r: Math.max(14, q.s * 0.16) });
      items.push({ z: q.z - 0.1, fn: function () {
        var ip = n.state === 'got' ? inkP(n.id) : 2;
        var r = q.s * (n.stat ? 0.07 : 0.12), front = q.z < 0.2 || model.sel === n.id, got = n.state === 'got' && ip >= 1, can = n.state === 'can' || (n.state === 'got' && ip < 1);
        if (ip >= 1 && ip < 2) { var k2 = ip - 1; ctx.save(); ctx.strokeStyle = 'rgba(255,233,168,' + (1 - k2) + ')'; ctx.lineWidth = 2.5 * (1 - k2) + 0.5; ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(q.x, q.y, r * (1.2 + k2 * 4), 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }   // 灯った瞬間に、金の輪が広がって消える
        var tw = can ? 0.5 + 0.5 * Math.sin(clock() / 260) : 0;
        ctx.save();
        // 星の形（2026-11-29 自動改善・provisional）：覚えた＝金の光の星（やわらかな光の暈・ゆっくり回る十字の光芒・白い芯）、
        // 覚えられる＝息をするように明るくなる白い星（中は空、外に光の輪）、まだ＝遠くの小さな星（細い線だけ）。組み合わせの星の輪は、小さな星が回る軌道
        var ph = 0; for (var hc = 0; hc < n.id.length; hc++) ph += n.id.charCodeAt(hc) * (hc + 1);
        var now = clock() / 1000, star = function (rr, inner) { ctx.beginPath(); if (n.stat) ctx.arc(q.x, q.y, rr, 0, Math.PI * 2); else { for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4 - Math.PI / 2, r1 = i % 2 ? rr * inner : rr; ctx.lineTo(q.x + Math.cos(a) * r1, q.y + Math.sin(a) * r1); } ctx.closePath(); } };
        ctx.globalAlpha = 1;
        if (got) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          var halo = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3.2); halo.addColorStop(0, 'rgba(255,226,150,.45)'); halo.addColorStop(0.35, 'rgba(242,190,90,.14)'); halo.addColorStop(1, 'rgba(242,190,90,0)');
          ctx.fillStyle = halo; ctx.fillRect(q.x - r * 3.2, q.y - r * 3.2, r * 6.4, r * 6.4);
          if (!n.stat) {   // 十字の光芒（長い十字と、45度の短い十字）。ゆっくり回って、ときどき強くまたたく
            var rot = now * 0.25 + ph, fl = 0.75 + 0.25 * Math.sin(now * 1.7 + ph);
            [[r * 3 * fl, 0], [r * 1.7 * fl, Math.PI / 4]].forEach(function (L) {
              for (var k = 0; k < 4; k++) { var a = rot + L[1] + k * Math.PI / 2, ex = q.x + Math.cos(a) * L[0], ey = q.y + Math.sin(a) * L[0];
                var lg = ctx.createLinearGradient(q.x, q.y, ex, ey); lg.addColorStop(0, 'rgba(255,240,200,.85)'); lg.addColorStop(1, 'rgba(255,240,200,0)');
                ctx.strokeStyle = lg; ctx.lineWidth = L[1] ? 0.8 : 1.2; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(ex, ey); ctx.stroke(); }
            });
          }
          ctx.restore();
          var gg = ctx.createRadialGradient(q.x - r * 0.25, q.y - r * 0.3, 0, q.x, q.y, r); gg.addColorStop(0, '#fffaf0'); gg.addColorStop(0.45, '#f6d78e'); gg.addColorStop(1, '#c9932e');
          star(r, 0.34); ctx.fillStyle = gg; ctx.fill(); ctx.strokeStyle = 'rgba(255,246,220,.9)'; ctx.lineWidth = 1; ctx.stroke();
        } else if (can) {
          var br = 0.5 + 0.5 * Math.sin(now * 2.4 + ph);   // 息をするように
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          var hg = ctx.createRadialGradient(q.x, q.y, r * 0.3, q.x, q.y, r * (2 + br)); hg.addColorStop(0, 'rgba(200,220,255,' + (0.18 + br * 0.2) + ')'); hg.addColorStop(1, 'rgba(200,220,255,0)');
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(q.x, q.y, r * (2 + br), 0, Math.PI * 2); ctx.fill(); ctx.restore();
          star(r, 0.38); ctx.fillStyle = 'rgba(40,52,110,.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,' + (0.7 + br * 0.3) + ')'; ctx.lineWidth = 1.4; ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,' + (0.6 + br * 0.4) + ')'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1, r * 0.16), 0, Math.PI * 2); ctx.fill();   // まん中の小さな光
          ctx.strokeStyle = 'rgba(220,232,255,' + (0.35 * (1 - br)) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q.x, q.y, r * (1.3 + br * 0.6), 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.globalAlpha = 0.55 + 0.15 * Math.sin(now * 0.9 + ph);
          star(r * 0.8, 0.3); ctx.fillStyle = 'rgba(30,34,70,.5)'; ctx.fill(); ctx.strokeStyle = 'rgba(150,156,200,.75)'; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = 'rgba(200,206,240,.8)'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(0.8, r * 0.1), 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 0.5;
        }
        if (n.combo) {   // 輪の数＝関わる体系の数-1。輪は少しかたむいた軌道で、それぞれに小さな星が回る
          for (var k = 1; k < n.combo.length; k++) {
            var orx = r * (1.35 + k * 0.38), ory = orx * 0.42, tilt = -0.35 + k * 0.5, oa = now * (0.9 / k) + ph + k;
            ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(tilt);
            ctx.strokeStyle = got ? 'rgba(242,212,138,.8)' : 'rgba(143,224,208,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(0, 0, orx, ory, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = got ? '#fff2c8' : '#c8fff2'; ctx.beginPath(); ctx.arc(Math.cos(oa) * orx, Math.sin(oa) * ory, Math.max(1.2, r * 0.13), 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
        if (hoverId === n.id && model.sel !== n.id) { ctx.save(); ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,240,200,.85)'; ctx.lineWidth = 1.2; ctx.shadowColor = '#ffe9a8'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(q.x, q.y, r * 1.9, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }   // カーソルの下の星
        if (model.sel === n.id) {   // 選んだ星：回る粒の輪と、外の細い輪
          var ra = r * 2.2, pr = []; for (var i2 = 0; i2 <= 40; i2++) { var a2 = clock() / 1400 + i2 / 40 * Math.PI * 2; pr.push({ x: q.x + Math.cos(a2) * ra, y: q.y + Math.sin(a2) * ra }); }
          dots(pr, '#bcd2ff', 2.2, 5, 0); ctx.strokeStyle = 'rgba(188,210,255,.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(q.x, q.y, ra + 4, 0, Math.PI * 2); ctx.stroke(); }
        ctx.globalAlpha *= front ? 1 : (got || can ? 0.75 : 0.4);   // 奥の名前も読めるように（2026-11-30 サニー「技の書の中身はもっと見やすく」。前は 0.6・0.18）
        var fs = Math.max(13, Math.min(24, q.s * 0.15)), ty = q.y + r + fs + 1;   // 字を大きく（前は 11〜20）
        labels.push({ t: n.label || n.id, x: q.x, y: ty, fs: fs, z: q.z, a: ctx.globalAlpha, font: (got ? '700 ' : '600 ') + fs + 'px "Shippori Mincho B1", serif', fill: got ? '#f6e2a8' : can ? '#ffffff' : '#a9aed0',
          pri: (model.sel === n.id || hoverId === n.id ? 8 : 0) + (got || can ? 2 : 0) + (front ? 1 : 0) });
        ctx.restore();
      } });
    });
    items.sort(function (a, b) { return b.z - a.z; });
    items.forEach(function (it) { it.fn(); });
    (function () {   // 名前どうしが重なって読めない（2026-12-04 自動改善：740×360 で「崩し・眩光」などが重なっていた）
      var put = baseRects.slice(), mk = (model.key || '') + '|';
      labels.forEach(function (L) { L.st = labSt[mk + L.t] || (labSt[mk + L.t] = { v: 0, dy: 0, on: false }); });
      labels.sort(function (a, b) { return (b.pri + (b.st.on ? 0.5 : 0)) - (a.pri + (a.st.on ? 0.5 : 0)) || a.z - b.z; });   // 今出ている名前を少し優先（出たり消えたりをくり返さない）
      labels.forEach(function (L) {
        var S = L.st;
        ctx.save(); ctx.font = L.font; ctx.textAlign = 'center';
        var w = ctx.measureText(L.t).width, placed = false;
        (S.dy ? [S.dy, 0] : [0, L.fs * 1.05]).some(function (dy) {
          var r = { l: L.x - w / 2 - 2, r: L.x + w / 2 + 2, t: L.y + dy - L.fs - 3, b: L.y + dy + 4 };
          if (put.some(function (o) { return r.l < o.r && r.r > o.l && r.t < o.b && r.b > o.t; })) return false;
          put.push(r); S.dy = dy; placed = true; return true;
        });
        S.on = placed; S.v += ((placed ? 1 : 0) - S.v) * 0.2;   // 置けない名前は、ふわっと消す（星にカーソルを合わせる・押すと名前が出る）
        if (S.v < 0.03) { ctx.restore(); return; }
        var y = L.y + S.dy;
        ctx.globalAlpha = L.a * S.v;
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,26,.85)'; ctx.strokeText(L.t, L.x, y);
        ctx.fillStyle = L.fill; ctx.fillText(L.t, L.x, y);
        ctx.restore();
      });
    })();
    if (focusSys) {
      ctx.font = '700 15px "Shippori Mincho B1", serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#f6e2a8';
      ctx.fillText(focusSys + (window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'の柱（ダブルタップで戻る）' : 'の柱（ダブルクリックで戻る）'), 10, 20); /* タッチの端末ではダブルタップ（2026-12-03） */
    }
  }

  function loop() {
    raf = 0;
    if (!cv || !document.body.contains(cv) || cv.offsetParent === null) return;
    if (aim) {   // 柱へ寄る・戻る動き
      var k = 0.14, dy = Math.atan2(Math.sin(aim.yaw - yaw), Math.cos(aim.yaw - yaw));
      yaw += dy * k; zoom += (aim.zoom - zoom) * k; camX += (aim.x - camX) * k; camZ += (aim.z - camZ) * k; camY += (aim.y - camY) * k;
      if (!aim.keepPan) { panX += (0 - panX) * k; panY += (0 - panY) * k; }
      if (Math.abs(dy) < 0.002 && Math.abs(aim.zoom - zoom) < 0.01 && Math.abs(aim.x - camX) < 0.01) aim = null;
    } else if (!drag && !focusSys && zoom < 1.15 && Date.now() > idleUntil && !calm()) yaw += 0.0035 * (hoverOn ? 0.12 : 1);   // マウスが木の上にあるあいだは、ほとんど止める（星を押しやすく。2026-11-29 自動改善）
    draw();
    raf = requestAnimationFrame(loop);
  }
  // 柱を押した：その柱を正面に回して寄る
  function pickPillar(x, y) {
    var best = null;
    SL().forEach(function (s) {
      var p = P(s), a = proj(p[0], 0, p[1]), b = proj(p[0], TOP, p[1]);
      var vx = b.x - a.x, vy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1)));
      var d = Math.hypot(a.x + vx * t - x, a.y + vy * t - y), lim = Math.max(18, PW * a.s * 1.6);
      if (d <= lim && (!best || a.z < best.z)) best = { s: s, z: a.z };
    });
    return best && best.s;
  }
  function focusOn(s) {
    focusSys = s;
    if (!s) { aim = { yaw: yaw, zoom: 1, x: 0, z: 0, y: 1.9 }; return; }
    var p = P(s), th = Math.atan2(p[1], p[0]);
    aim = { yaw: -Math.PI / 2 - th, zoom: 2.4, x: p[0], z: p[1], y: 1.75 };
  }
  function pick(x, y) {
    var best = null;
    (model.hits || []).forEach(function (h) {
      var d = Math.hypot(h.x - x, h.y - y);
      if (d <= h.r && (!best || h.z < best.z)) best = h;
    });
    return best;
  }
  function size() {
    var r = cv.getBoundingClientRect(); dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  // (px,py) の所を動かさずに拡大・縮小する。画面の上の位置は「まん中からの距離×zoom＋ずらし」なので、ずらしを合わせればよい
  function zoomAt(f, px, py) {
    var z1 = Math.max(0.6, Math.min(4.5, zoom * f)), k = z1 / zoom;
    if (px == null) { px = W / 2; py = H * 0.42; }
    panX = px - W / 2 - (px - W / 2 - panX) * k; panY = py - H * 0.42 - (py - H * 0.42 - panY) * k;
    zoom = z1; if (zoom <= 1.02) { panX *= 0.5; panY *= 0.5; }   // ほぼもとの大きさにもどったら、ずらしも戻していく
    clampPan(); idleUntil = Date.now() + 5000; aim = null;
  }
  function clampPan() { var mx = W * 0.6 * zoom, my = H * 0.6 * zoom; panX = Math.max(-mx, Math.min(mx, panX)); panY = Math.max(-my, Math.min(my, panY)); }
  function zoomBy(f) { zoomAt(f); }
  function mount(el, m, pickFn) {
    cv = el; ctx = cv.getContext('2d'); model = m; onPick = pickFn; pts = {}; pinch = null;
    // 時期より先は見せない（2026-11-30 サニー「序盤のときは序盤の部分しか見えないように」「中盤終盤は見えないようにしておく」）。連携技は終盤からなので、そのまま
    if (m.era && m.era < 3) {
      var E = m.era; m.top = E; m.nodes = m.nodes.filter(function (n) { return n.h <= E + 1e-6; });
      ['cap', 'fill'].forEach(function (k) { if (m[k]) Object.keys(m[k]).forEach(function (s) { m[k][s] = Math.min(m[k][s], E); }); });
    }
    model.pos = layout(m);
    model.state = {}; m.nodes.forEach(function (n) { model.state[n.id] = n.state; });
    inkSeen(m);
    size();
    cv.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = [e.clientX, e.clientY];
      var k = Object.keys(pts);
      if (k.length === 2) { drag = null; var r0 = cv.getBoundingClientRect(); pinch = { d: Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]), cx: (pts[k[0]][0] + pts[k[1]][0]) / 2 - r0.left, cy: (pts[k[0]][1] + pts[k[1]][1]) / 2 - r0.top }; return; }
      drag = { x: e.clientX, y: e.clientY, yaw: yaw, pitch: pitch, moved: 0, pan: e.button === 2 || e.shiftKey, px: panX, py: panY };   // 右ボタン・Shift＋ドラッグ：画面をずらす
      try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cv.addEventListener('pointerleave', function () { hoverOn = false; hoverId = null; cv.style.cursor = ''; });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'mouse' && !drag) {   // カーソルの下の星を光らせ、指の形に
        hoverOn = true; var rr = cv.getBoundingClientRect(), hh = pick(e.clientX - rr.left, e.clientY - rr.top);
        hoverId = hh ? hh.id : null; cv.style.cursor = hoverId ? 'pointer' : 'grab';
      }
      if (pts[e.pointerId]) pts[e.pointerId] = [e.clientX, e.clientY];
      var k = Object.keys(pts);
      if (pinch && k.length === 2) {   // 2本指：指のまん中を中心に拡大し、指ごと動かすと画面もずれる
        var d = Math.hypot(pts[k[0]][0] - pts[k[1]][0], pts[k[0]][1] - pts[k[1]][1]), r1 = cv.getBoundingClientRect();
        var cx = (pts[k[0]][0] + pts[k[1]][0]) / 2 - r1.left, cy = (pts[k[0]][1] + pts[k[1]][1]) / 2 - r1.top;
        panX += cx - pinch.cx; panY += cy - pinch.cy; zoomAt(d / pinch.d, cx, cy); pinch.d = d; pinch.cx = cx; pinch.cy = cy; return;
      }
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy));
      if (drag.moved > 4) aim = null;
      if (drag.pan) { panX = drag.px + dx; panY = drag.py + dy; clampPan(); return; }
      yaw = drag.yaw + dx * 0.01; pitch = Math.max(0.05, Math.min(0.9, drag.pitch + dy * 0.006));
    });
    function up(e) {
      var wasPinch = !!pinch; delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null;
      var d = drag; drag = null; idleUntil = Date.now() + 5000;
      if (wasPinch || !d || d.moved >= 8) return;
      var r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, h = pick(px, py);
      // ダブルクリック（ダブルタップ）でズーム：柱の上ならその柱に寄る、ほかは大きく／もとに戻す
      var now = Date.now(), dbl = now - lastTap.t < 380 && Math.hypot(px - lastTap.x, py - lastTap.y) < 30;
      lastTap = dbl ? { t: 0, x: 0, y: 0 } : { t: now, x: px, y: py };
      if (dbl) {
        var ps = pickPillar(px, py);
        if (ps && ps !== focusSys) focusOn(ps);
        else if (focusSys || zoom > 1.6) focusOn(null);
        else { zoomAt(2, px, py); aim = null; }   // さわった所を中心に大きく
        return;
      }
      if (h && onPick) onPick(h.id);   // 1回押す：星を選ぶ
    }
    cv.addEventListener('pointerup', up);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    cv.addEventListener('wheel', function (e) { e.preventDefault(); var r = cv.getBoundingClientRect(); zoomAt(Math.pow(1.0015, -e.deltaY), e.clientX - r.left, e.clientY - r.top); }, { passive: false });   // ホイール：カーソルの所を中心に
    cv.addEventListener('pointercancel', function (e) { delete pts[e.pointerId]; pinch = null; drag = null; });
    // 指を置いたまま画面を切りかえた・ほかのアプリへ移った（pointerup も pointercancel も来ないことがある）：つまんだ・引いた途中を全部わすれる（2026-11-29 プロデュース室 案4）
    var lose = function () { for (var k in pts) delete pts[k]; pinch = null; drag = null; };
    cv.addEventListener('lostpointercapture', function (e) { delete pts[e.pointerId]; if (!Object.keys(pts).length) { pinch = null; drag = null; } });
    window.addEventListener('blur', lose); document.addEventListener('visibilitychange', function () { if (document.hidden) lose(); });
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function turn(d) { yaw += d; idleUntil = Date.now() + 5000; aim = null; }
  window.addEventListener('resize', function () { if (cv && document.body.contains(cv)) size(); });
  return { mount: mount, turn: turn, zoomBy: zoomBy, focus: function (s) { focusOn(s); }, focused: function () { return focusSys; } };
})();
