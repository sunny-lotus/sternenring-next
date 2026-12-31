// 画面と操作（見やすさ版）。
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var ROLE = ['前衛', '中衛', '後衛'];
  var pick = { enc: 'normal', kit: 'custom', tune: 'tense' };
  var FP = new URLSearchParams(location.search), FIELD = FP.get('field') === '1';   // フィールドから開いたか（2026-11-22）
  var B = null, turnSave = null;
  // 状態：idle / menu / list / target / swap1 / swap2 / play / result
  var st = { mode: 'title', actor: null, list: null, skill: null, swapOut: null };
  var cmds = {};

  // ================= タイトル =================
  function kitNote(k) {
    return { standard: 'ナハトは崩し斬り・かばう・断ち込み。連携と回復のバランス型',
      counter: 'ナハトは誘い斬りで引きつけ、リベンジの反撃で崩す',
      chase: 'ナハトの追撃を1ターン2回まで。連撃でブレイクゲージを削って追撃',
      custom: '技の書で覚えた技は全部使える。パッシブだけコストで選ぶ（上限は時期で増える）' }[k];
  }

  // ================= スキル編成 =================
  var lo = { who: 'N', set: null, open: true };
  try { lo.wide = localStorage.getItem('sr-book-wide') === '1'; } catch (e) {}   // 広げたかどうかは、この端末に覚えておく
  var SYSCOL = { 構築: '#e8c372', 循環: '#6ed2c8', 観測: '#96a0ff', 干渉: '#eb7878' };
  // 技の札（2026-11-29 サニー「技の詳細が分かりづらい」「エクスペディション33を参考にして」・provisional）
  // 長い一文をやめて、ひと目で読める順に分ける：名前とMP → 種類の札 → 対象・連撃・威力・ブレイク削りの目盛り → 効果（1行ずつ） → 気をつけること（赤） → ことばの説明 → 覚え方（進み具合の帯）
  var KW = {   // 説明に出てくることば（出てきたものだけ、下に短く説明する）
    'ブレイクゲージ': '敵の構えの強さ。0にするとブレイク',
    'ブレイク': 'ブレイクゲージが0になった大きな隙。そのあいだは大きなダメージが入る',
    '無防備': '受けるダメージ2倍・回復を受けつけない',
    '反動': '使った人のHPが減る',
    '燃え尽き': '力を出し切って、しばらく弱る',
    '現象': '攻撃に乗る属性のようなもの。敵によって効き方が変わる'
  };
  var kmax = null;
  function skMax() {   // 目盛りの最大（攻撃の技でいちばん強いもの）
    if (kmax) return kmax; kmax = { hp: 1, kd: 1 };
    Object.keys(SR.skills).forEach(function (k) { var a = SR.skills[k]; if (a.kind !== 'attack' || a.item) return; kmax.hp = Math.max(kmax.hp, (a.hp || 0) * (a.hits || 1)); kmax.kd = Math.max(kmax.kd, (a.kd || 0) * (a.hits || 1)); });
    return kmax;
  }
  function kwMark(t, used) { return t.replace(/ブレイクゲージ|ブレイク|無防備|反動|燃え尽き|現象/g, function (w) { used[w] = 1; return '<em class="kw">' + w + '</em>'; }); }
  function bar(v, max, lab, num) { return '<span class="skb"><span class="l">' + lab + '</span><span class="g"><i style="width:' + Math.max(4, Math.min(100, v / max * 100)) + '%"></i></span><span class="n">' + num + '</span></span>'; }
  SR.skillCard = function (sid, who, opt) {
    opt = opt || {};
    var a = SR.skills[sid], nd = SR.ctreeNode(sid), P = SR.passives && SR.passives[sid], G = SR.growth, used = {};
    var sys = nd ? nd.sys : null, col = sys ? SYSCOL[sys] : '#f2d48a';
    var h = '<div class="skc" style="--sc:' + col + '">';
    // 名前とMP（いちばん大きく）
    var cost = a ? a.cost || 0 : null;
    h += '<div class="skc-h"><b class="nm">' + SR.skillName(sid) + '</b>' + (a && !a.item ? '<span class="mp"><small>MP</small>' + cost + '</span>' : P ? '<span class="mp"><small>コスト</small>' + P[1] + '</span>' : '') + '</div>';
    // 種類の札
    var tags = [];
    if (a) { var cat = SR.typeLabel[SR.category(sid)]; if (cat) tags.push(cat); }
    if (nd) tags.push(nd.stat ? '能力の星' : nd.combo ? nd.combo.join('＋') : sys);
    else if (a && a.owner && SR.UNIQUE_NAMES[a.owner]) tags.push(SR.UNIQUE_NAMES[a.owner]);
    else if (a && a.link) tags.push((a.with.length + 1) + '人・' + (a.join ? '合わせ技' : '力を借りる'));
    else if (P) tags.push('パッシブ');
    if (a && a.kind !== 'wait') tags.push(SR.weightLabel(a));
    h += '<div class="skc-t">' + tags.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '</div>';
    var fx = [], risk = [];
    if (a && a.kind === 'attack') {
      var M = skMax(), n = a.hits || 1;
      h += '<div class="skc-s"><span class="skp"><span class="l">対象</span><b>' + (a.all ? '敵全体' : a.scatter ? '敵にばらまく' : '敵一体') + '</b></span>' + (n > 1 ? '<span class="skp"><span class="l">連撃</span><b>' + n + '回</b></span>' : '') +
        '<span class="skp ' + (a.brave ? 'ok' : 'no') + '"><span class="l">ブレイク</span><b>' + (a.brave ? 'できる' : 'できない') + '</b></span></div>';
      h += '<div class="skc-g">' + bar((a.hp || 0) * n, M.hp, '威力', (a.hp || 0) * (SR.hpScale || 1) + (n > 1 ? '×' + n : '')) + bar((a.kd || 0) * n, M.kd, '削り', (a.kd || 0) + (n > 1 ? '×' + n : '')) + '</div>';
      if (!a.brave) fx.push('ブレイクゲージは1（あと一押し）までしか減らせない');
      if (a.phen) fx.push('現象：' + SR.phenText(a.phen));
      if (a.finisher) fx.push('ブレイク中の相手に' + a.finisher + '倍');
      if (a.breakBonus) fx.push('この技でブレイクさせると威力' + a.breakBonus + '倍');
      if (a.desperate) fx.push('自分のブレイクゲージが少ないほど強い');
      if (a.allK) fx.push('残りのブレイクゲージが多いほど強い（撃つとブレイクゲージ1）');
      if (a.taunt) fx.push('相手の攻撃を自分へ引きつける');
      if (a.antiSpell) fx.push('術を使う相手にブレイクゲージ削り2倍');
      if (a.needBroken) fx.push('ブレイク中の敵がいるときだけ使える');
      if (a.recoilTo) risk.push('反動でHPが今の' + Math.round(a.recoilTo * 100) + '%まで減る');
      if (a.teamRecoil) risk.push('反動で前線の味方全員のHPが半分');
      if (a.exhaust) risk.push('次のターンは動けない');
      if (a.expose) risk.push('次のターンの終わりまで無防備');
    } else if (a) {
      String(SR.describe(a)).split(/。|・(?=[^０-９0-9])/).forEach(function (t) { t = t.trim(); if (t) fx.push(t); });
    } else if (P) fx.push(P[2]);
    else if (nd) String(nd.fx).split('・').forEach(function (t) { if (t.trim()) fx.push(t.trim()); });   // 能力の星も1行ずつ
    if (a && a.inflict && SR.statuses[a.inflict[0]]) fx.push('<span class="stt" style="--c:' + SR.statuses[a.inflict[0]].color + '">' + SR.statuses[a.inflict[0]].name + '</span>を付ける（' + a.inflict[1] + 'ターン）：' + SR.statuses[a.inflict[0]].fx);
    if (a && a.exploit && SR.statuses[a.exploit[0]]) fx.push('<span class="stt" style="--c:' + SR.statuses[a.exploit[0]].color + '">' + SR.statuses[a.exploit[0]].name + '</span>の相手に威力' + a.exploit[1] + '倍');
    if (fx.length) h += '<ul class="skc-f">' + fx.map(function (t) { return '<li>' + kwMark(t, used) + '</li>'; }).join('') + '</ul>';
    if (risk.length) h += '<ul class="skc-r">' + risk.map(function (t) { return '<li>' + kwMark(t, used) + '</li>'; }).join('') + '</ul>';
    var kws = Object.keys(used).filter(function (w) { return !(w === 'ブレイク' && used['ブレイクゲージ']); });
    if (kws.length) h += '<div class="skc-k">' + kws.map(function (w) { return '<span><b>' + w + '</b>' + KW[w] + '</span>'; }).join('') + '</div>';
    // 覚え方（魔法の星）：本・経験値の帯・前の技
    if (nd && who && G && who !== 'N' && !opt.noLearn) {
      var got = G.has(who, sid), ss = nd.combo || [nd.sys], need = SR.cumExp(nd.h);
      h += '<div class="skc-l' + (got ? ' got' : '') + '"><div class="lt">' + (got ? '覚えた' : '覚えるには') + '</div>';
      if (!got) {
        ss.forEach(function (s) {
          var hb = G.hasBook(s, nd.tier), e = Math.min(need, G.exp(who, s));
          h += '<div class="lr"><span class="ck' + (hb ? ' on' : '') + '"></span>' + s + 'の書・' + SR.bookTier[nd.tier] + '</div>' +
            '<div class="lr"><span class="ck' + (e >= need ? ' on' : '') + '"></span>' + s + 'の経験値<span class="xb2"><i style="width:' + (e / need * 100) + '%;background:' + SYSCOL[s] + '"></i></span><small>' + Math.round(e) + '/' + Math.round(need) + '</small></div>';
        });
        nd.req.forEach(function (r) { h += '<div class="lr"><span class="ck' + (G.has(who, r) ? ' on' : '') + '"></span>前に「' + SR.skillName(r) + '」</div>'; });
      }
      h += '</div>';
    }
    return h + '</div>';
  };
  // 技の書（2026-11-21 一画面に収める形）：上に人・タブ・時期、下に中身。中身はスクロールしない
  //   コモン：左にツリー（3D／平面）、右に「詳細・重点・本屋・一覧」の切り替え
  //   ユニーク・パッシブ：小さな札を並べる。くわしい説明は長押し（カーソルを乗せる）で出る
  function bookHTML(id, charTabs) {
    var G = SR.growth, era = G.era();
    /* 試し用のボタン（覚えたことにする・親密度+20 など）は、開発者だけに出す（2026-11-30 サニー「開発者だけに出す」）。フィールドのメニューでは出さず、「イベントで覚える」「覚えた」とだけ書く。戦闘の試作（フィールドの外）と開発の窓では、今までどおり */
    var TRY = !FIELD || document.body.classList.contains('fdev-win');
    var tab = lo.btab || 'common'; if (id === 'N' && tab === 'common') tab = FIELD && !G.linkOpen() ? 'unique' : 'link'; /* 連携技がまだの間は、ナハトの技の書を刀剣術から開く（まだ使えない頁で始めない。2026-12-05 自動改善） */ if (id !== 'N' && tab === 'link') tab = 'common';
    var h = '<div class="bk-top">' + charTabs + '<div class="row btabs">' + (id === 'N' ? [['unique', SR.uniqueName(id)], ['link', SR.LINK_NAME], ['passive', 'パッシブ']] : [['common', SR.COMMON_NAME], ['unique', SR.uniqueName(id)], ['passive', 'パッシブ']]).map(function (b) {
      return '<button class="btn' + (tab === b[0] ? ' sel' : '') + '" data-nav data-lo="btab" data-id="' + b[0] + '">' + b[1] + '</button>';
    }).join('') + '</div><div class="row bk-era"><span class="small">時期</span>' + [1, 2, 3].map(function (n) {
      return '<button class="btn mini' + (era === n ? ' sel' : '') + '" data-nav data-lo="era" data-id="' + n + '">' + SR.eraName[n] + '</button>';
    }).join('') + (FIELD ? '' : '<span class="gold">' + SR.moneyHTML(G.gold()) + '</span>') + '</div></div>';   // フィールドでは上の段にラベルなしのお金を出さない（本屋の中だけで見せる）
    // 広げる（2026-11-29 サニー「ツリーは枠がもっと広いと見やすい」）：ツリーを横いっぱいに。星を押すと、説明は右に重ねて出す（閉じるで消える）
    var wideBtn = '<button class="btn mini" data-nav data-lo="wide" data-id="' + (lo.wide ? '0' : '1') + '">' + (lo.wide ? 'もとの幅' : '広げる') + '</button>';
    var unselBtn = lo.wide ? '<button class="btn mini skc-x" data-nav data-lo="unsel">閉じる</button>' : '';
    h += '<div class="bk-main' + (lo.wide && (tab === 'common' || tab === 'link') ? ' wide' : '') + (lo.sel ? ' haspick' : '') + '">';
    if (tab === 'common') {
      // ---- 左：ツリー ----
      var SYS = SR.baseSystems, CW = 230, W = CW * SYS.length, HT = 360, H = 40 + HT + 56, pos = {};
      function YB(hh) { return H - 56 - SR.visH(hh) * HT; }   // 段の長さは経験値に比例（初級は短く、上級は長く）
      SYS.forEach(function (s, ci) {
        [1, 2, 3].forEach(function (t) {
          var col = SR.ctree.filter(function (n) { return n.sys === s && n.tier === t && !n.combo; }).sort(function (a, b) { return a.h - b.h; });
          col.forEach(function (n, i) { pos[n.id] = { x: ci * CW + CW / 2 + (col.length > 1 ? (i % 2 ? 52 : -52) : 0), y: YB(n.h) }; });
        });
      });
      SR.ctree.forEach(function (n) { if (n.combo) { var mi = n.combo.reduce(function (t, s) { return t + SYS.indexOf(s); }, 0) / n.combo.length; pos[n.id] = { x: mi * CW + CW / 2, y: YB(n.h) }; } });
      var svg = '<svg class="cst one" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet">';
      [1, 2, 3].forEach(function (t) {
        var y0 = YB(t), y1 = YB(t - 1);
        svg += '<rect x="0" y="' + y0 + '" width="' + W + '" height="' + (y1 - y0) + '" class="band"/><text x="6" y="' + (y0 + 14) + '" class="bt">' + SR.bookTier[t] + '（経験値' + SR.tierExp(t) + '）</text>';
      });
      SYS.forEach(function (s, ci) {
        var x = ci * CW + CW / 2, yf = YB(G.fill(id, s)), yc = YB(G.books(s)), yb = H - 56;
        svg += '<rect x="' + (x - 10) + '" y="' + yc + '" width="20" height="' + (yb - yc) + '" class="glass"/><rect x="' + (x - 10) + '" y="' + yf + '" width="20" height="' + (yb - yf) + '" fill="' + SYSCOL[s] + '" opacity=".45"/>' +
          '<line x1="' + (x - 30) + '" x2="' + (x + 30) + '" y1="' + yc + '" y2="' + yc + '" class="capl"/>';
      });
      SYS.forEach(function (s, ci) {
        var x = ci * CW + CW / 2, fav = SR.tree.start[id] === s, n = SR.ctree.filter(function (m) { return m.sys === s; }), got = n.filter(function (m) { return G.has(id, m.id); }).length;
        svg += '<g class="root' + (fav ? ' fav' : '') + '"><path d="M' + (x - 46) + ' ' + (H - 6) + ' Q' + x + ' ' + (H - 40) + ' ' + (x + 46) + ' ' + (H - 6) + '"/>' +
          '<text x="' + x + '" y="' + (H - 26) + '" class="rn">' + s + (fav ? '・得意' : '') + '</text><text x="' + x + '" y="' + (H - 10) + '" class="rc">' + got + '/' + n.length + '</text></g>';
      });
      SR.ctree.forEach(function (n) {
        var b = pos[n.id], froms = n.req.map(function (r) { return { p: pos[r], lit: G.has(id, r) && G.has(id, n.id) }; });
        if (n.combo) n.combo.forEach(function (s) { froms.push({ p: { x: SYS.indexOf(s) * CW + CW / 2, y: YB(n.h) }, lit: G.fill(id, s) >= n.h, beam: true }); });
        if (!froms.length) froms.push({ p: { x: SYS.indexOf(n.sys) * CW + CW / 2, y: H - 40 }, lit: G.has(id, n.id) });
        froms.forEach(function (f) { if (!f.p) return; svg += '<line x1="' + f.p.x + '" y1="' + f.p.y + '" x2="' + b.x + '" y2="' + b.y + '" class="cl' + (f.lit ? ' lit' : '') + (f.beam ? ' beam' : '') + '"/>'; });
      });
      SR.ctree.forEach(function (n) {
        var p = pos[n.id], got = G.has(id, n.id), why = got ? '' : G.why(id, n.id), st = got ? 'got' : why ? 'lock' : 'can', sel = lo.sel === n.id;
        var shape = n.stat ? '<circle r="7"/>' : '<path d="M0 -14 L4 -4 L14 0 L4 4 L0 14 L-4 4 L-14 0 L-4 -4 Z"/>';
        svg += '<g class="cn ' + st + (n.stat ? ' stat' : '') + (n.combo ? ' combo' : '') + (sel ? ' sel' : '') + '" transform="translate(' + p.x + ',' + p.y + ')" data-lo="sel" data-id="' + n.id + '">' +
          (n.combo ? [1, 2, 3].slice(0, n.combo.length - 1).map(function (k) { return '<circle class="cring" r="' + (13 + k * 4) + '"/>'; }).join('') : '') +
          '<circle class="hit" r="22"/>' + (sel ? '<circle class="ring" r="19"/>' : '') + shape + '<text y="' + (n.stat ? 19 : 26) + '">' + SR.skillName(n.id) + '</text></g>';
      });
      svg += '</svg>';
      var v3 = lo.view !== '2d';
      h += '<div class="bk-left"><div class="row t3bar">' +
        (v3 ? '<button class="btn mini" data-nav data-lo="rot" data-id="-1">左へ回す</button><button class="btn mini" data-nav data-lo="rot" data-id="1">右へ回す</button><button class="btn mini" data-nav data-lo="zoom" data-id="1.25">大きく</button><button class="btn mini" data-nav data-lo="zoom" data-id="0.8">小さく</button>' : '') +
        '<button class="btn mini" data-nav data-lo="view" data-id="' + (v3 ? '2d' : '3d') + '">' + (v3 ? '平面で見る' : '立体で見る') + '</button>' + wideBtn + '</div>' +
        (v3 ? '<div class="cbox t3"><canvas id="tree3d"></canvas></div>' : '<div class="cbox flat">' + svg + '</div>') + '</div>';
      // ---- 右：詳細・重点・本屋・一覧 ----
      var side = lo.side || 'detail';
      h += '<div class="bk-side"><div class="row stabs">' + [['detail', '詳細'], ['focus', '重点'], ['shop', '本屋'], ['list', '一覧']].map(function (b) {
        return '<button class="btn mini' + (side === b[0] ? ' sel' : '') + '" data-nav data-lo="side" data-id="' + b[0] + '">' + b[1] + '</button>';
      }).join('') + unselBtn + '</div><div class="sbody">';
      if (side === 'detail') {
        var sn = SR.ctreeNode(lo.sel), snNext = false;
        if (!sn && FIELD) { var nx = SR.ctree.filter(function (n) { return !G.has(id, n.id); }).map(function (n) { var w = G.why(id, n.id) || '', m = /経験値あと(\d+)/.exec(w); return { n: n, w: w, k: !w ? -1 : m ? +m[1] : 1e9 }; }).sort(function (p, q) { return p.k - q.k; })[0]; if (nx && nx.k < 1e9) { sn = nx.n; snNext = nx.k < 0 ? 'いま覚えられる星' : 'つぎに覚える星'; } } /* 星を選ぶ前は、いま覚えられる星を一つ見せておく（右の紙が空のままにならない。選んだ状態は変えない。2026-12-04 自動改善） */
        if (sn) {
          h += (snNext ? '<div class="small bk-next">' + snNext + '</div>' : '') + SR.skillCard(sn.id, id) + (snNext ? '<div class="small bk-tip bk-howto"><details><summary data-nav>見方と動かし方</summary>下の四つの体系から上へ育てていく。柱のあいだの輪のついた星は、二つ以上の体系を育てて覚える。<br>大きな星＝技、小さな星＝能力の星。<br>ダブルクリック（ダブルタップ）で柱に寄る。ほかの所はその場所を大きく。<br>2本指・ホイールで、さわった所を中心に大きく。右ボタンか2本指で動かす。</details></div>' : '') /* つぎに覚える星を出した時も、見方と動かし方は下に閉じて残す（2026-12-04 自動改善） */;   // 技の札（2026-11-29 エクスペディション33を参考に）
        } else h += '<div class="small bk-tip">星を押すと、ここにくわしく出る。<details><summary data-nav>見方と動かし方</summary>下の四つの体系から上へ育てていく。柱のあいだの輪のついた星は、二つ以上の体系を育てて覚える。<br>大きな星＝技、小さな星＝能力の星。<br>ダブルクリック（ダブルタップ）で柱に寄る。ほかの所はその場所を大きく。<br>2本指・ホイールで、さわった所を中心に大きく。右ボタンか2本指で動かす。</details></div>' /* 序盤は読む量を減らす（2026-11-30 サニー「序盤の時って情報量多いとやる気失せる」）：一行だけ見せ、残りは押したら開く */;
      } else if (side === 'focus') {
        h += '<div class="small">重点を一つ選ぶ。戦うたびに経験値が入る（通常戦' + SR.growthCfg.focusNormal + '・ボス' + SR.growthCfg.focusBoss + '）。行動でも少しずつたまる。</div><div class="fsel">' +
          SR.baseSystems.map(function (s) {
            var e = G.exp(id, s), cap = SR.cumExp(G.books(s)), all = SR.cumExp(3), full = e >= cap;
            return '<button class="btn fx' + (G.focus(id) === s ? ' sel' : '') + '" data-nav data-lo="focus" data-id="' + s + '"><span style="color:' + SYSCOL[s] + '">' + s + (SR.tree.start[id] === s ? '・得意' : '') + '</span>' +
              '<span class="xb"><i style="width:' + Math.min(100, e / all * 100) + '%;background:' + SYSCOL[s] + '"></i><s style="left:' + (cap / all * 100) + '%"></s></span>' +
              '<small>' + e + ' / ' + cap + (full ? '（上限・本が必要）' : '') + '</small></button>';
          }).join('') + '</div>';
      } else if (side === 'shop') {
        h += '<div class="small">本を買うと、その体系の柱の上限が上がる（仲間みんな）。時期が進むと中級・上級が並ぶ。</div>' + (FIELD ? '<div class="bkpurse">持っているお金 ' + SR.moneyHTML(G.gold()) + '</div>' : '') + '<div class="shop">' + SR.baseSystems.map(function (s) {
          var have = G.books(s), next = have + 1;
          if (next > 3) return '<span class="shopi"><b style="color:' + SYSCOL[s] + '">' + s + '</b>上級まで持っている</span>';
          var why = next > era ? SR.eraName[next] + 'から売られる' : G.gold() < SR.bookPrice[next] ? 'お金が足りない' : '';
          return '<span class="shopi"><b style="color:' + SYSCOL[s] + '">' + s + '</b>' + SR.bookTier[have] + 'まで' +
            '<button class="btn mini' + (why ? '' : ' primary') + '" data-nav data-lo="buy" data-id="' + s + '"' + (why ? ' disabled' : '') + '>' + SR.bookTier[next] + 'を買う ' + SR.moneyHTML(SR.bookPrice[next]) + '</button>' + (why ? '<small>' + why + '</small>' : '') + '</span>';
        }).join('') + '</div>';
      } else {
        var cs = SR.ctree.filter(function (n) { return SR.skills[n.id]; }).sort(function (a, b) { return a.tier - b.tier || SR.baseSystems.indexOf(a.sys) - SR.baseSystems.indexOf(b.sys); });
        h += '<div class="clist">' + cs.map(function (n) {
          var got = G.has(id, n.id);
          return '<div class="crow' + (got ? ' got' : '') + '" data-tip="' + n.id + '" data-tipwho="' + id + '" data-nav data-lo="sel" data-id="' + n.id + '"><b>' + SR.skillName(n.id) + '</b><span>' + (got ? '覚えた' : G.why(id, n.id)) + '</span></div>';
        }).join('') + '</div>';
      }
      h += '</div></div>';
    } else if (tab === 'unique') {
      var uni = Object.keys(SR.skills).filter(function (s) { return SR.skills[s].owner === id; });
      /* くわしい説明は、右の欄に出す（2026-11-30 サニー「この詳細を右側か左側に作って欲しい」：札の上に重なる窓だと、ほかの札がかくれた） */
      var pickU = lo.pick && SR.skills[lo.pick] && SR.skills[lo.pick].owner === id ? lo.pick : (FIELD ? uni.filter(function (s) { return G.hasU(id, s); })[0] || null : null); /* 札を選ぶ前は、覚えている最初の技の説明を出しておく（パッシブの頁と同じ。2026-12-04 自動改善） */
      h += '<div class="bk-left"><div class="bk-full"><div class="small">サブクエスト・イベントで増える。札を押す（カーソルを合わせる）と、右にくわしく出る。</div><div class="bk-grid">' + uni.map(function (s) {
        var start = SR.uniqueStart[id].indexOf(s) >= 0, got = G.hasU(id, s);
        return '<div class="node' + (got ? ' got' : ' lock') + (pickU === s ? ' picked' : '') + '"' + (TRY ? '' : ' data-nav') + ' data-tip="' + s + '" data-tipwho="' + id + '"><b>' + SR.skillName(s) + '</b>' +
          (start ? '<span class="st">最初から</span>' : !TRY && FIELD && !got ? '' /* フィールドでは、まだ覚えていない札に「イベントで覚える」をくり返さない（上の一行で言っている。2026-12-05 自動改善） */ : !TRY ? '<span class="st' + (got ? '' : ' ev') + '">' + (got ? '覚えた' : 'イベントで覚える') + '</span>' : got ? '<button class="btn mini" data-nav data-lo="uniq" data-id="' + s + '">覚えた（試し）→外す</button>'
            : '<button class="btn mini" data-nav data-lo="uniq" data-id="' + s + '">イベント → 覚えたことにする</button>') + '</div>';
      }).join('') + '</div></div></div><div class="bk-side"><div class="sbody" id="bkPick">' + (pickU ? SR.skillCard(pickU, id) + bkLockNote(pickU, id) : '<div class="small bk-tip">札を押す（カーソルを合わせる）と、ここにくわしく出る。</div>') + '</div></div>';
    } else if (tab === 'link') {
      // ---- ナハトの連携技：魔法と同じ3Dの柱。4本の柱は仲間4人、色は親密度 ----
      var open = G.linkOpen(), lside = lo.lside || 'detail', memK = SR.fieldCtx && SR.fieldCtx.members, inMemK = function (c) { return !memK || !memK.length || memK.indexOf(c) >= 0; }; /* 親密度・一覧も、まだ仲間でない人と、その人との技は出さない（2026-12-05 自動改善） */
      h += '<div class="bk-left"><div class="row t3bar"><button class="btn mini" data-nav data-lo="rot" data-id="-1">左へ回す</button><button class="btn mini" data-nav data-lo="rot" data-id="1">右へ回す</button>' +
        '<button class="btn mini" data-nav data-lo="zoom" data-id="1.25">大きく</button><button class="btn mini" data-nav data-lo="zoom" data-id="0.8">小さく</button>' + wideBtn + '</div>' +
        '<div class="cbox t3"><canvas id="tree3d"></canvas></div></div>';
      h += '<div class="bk-side"><div class="row stabs">' + [['detail', '詳細'], ['bond', '親密度'], ['list', '一覧']].map(function (b) {
        return '<button class="btn mini' + (lside === b[0] ? ' sel' : '') + '" data-nav data-lo="lside" data-id="' + b[0] + '">' + b[1] + '</button>';
      }).join('') + unselBtn + '</div><div class="sbody">';
      if (!open) h += '<div class="lk-note">' + (FIELD ? '連携技は、物語が進むと使えるようになる。' : '連携技は終盤に手に入る（上の「時期」を終盤にすると試せる）') + '</div>';
      function faces(a) { return a.with.map(function (c) { return '<img src="img/' + SR.img[c] + '_face.jpg?v=6" alt="' + SR.names[c] + '">'; }).join(''); }
      if (lside === 'detail') {
        var la = SR.skills[lo.sel];
        if (la && la.link) {
          var lg = G.hasLink(la.id);
          h += SR.skillCard(la.id, 'N').replace(/<\/div>$/, '') + '<div class="skc-l' + (lg ? ' got' : '') + '"><div class="lt">' + (lg ? '使える' : '使うには') + '</div><div class="lr"><span class="lk-f">' + faces(la) + '</span>' +
            la.with.map(function (c) { return SR.names[c] + 'との段' + la.need[c]; }).join('・') + '</div>' + (lg ? '' : '<div class="lr small">' + G.linkWhy(la.id) + '</div>') + '</div></div>';
        } else h += '<div class="small bk-tip">柱の星を押すと、ここにくわしく出る。<details><summary data-nav>見方と動かし方</summary>4本の柱は仲間4人。その仲間のイベントで1段目が開き、連携技を使うほど親密度がたまって柱に色がつく。<br>柱のあいだの輪のついた星は、3人以上の連携技。<br>ダブルクリック（ダブルタップ）で柱に寄る。ほかの所はその場所を大きく。<br>2本指・ホイールで、さわった所を中心に大きく。右ボタンか2本指で動かす。</details></div>';
      } else if (lside === 'bond') {
        var MAXB = SR.bondLv[2] + 20;
        h += '<div class="lk-bonds">' + SR.LINK_MATES.filter(inMemK).map(function (c) {
          var v = G.bond(c), ev = G.linkEv(c), lv = G.bondLvOf(c);
          return '<div class="lk-b"><img src="img/' + SR.img[c] + '_face.jpg?v=6" alt=""><b>' + SR.names[c] + '</b><span class="lk-lv">段' + lv + '</span>' +
            '<span class="xb"><i style="width:' + (ev ? Math.max(3, v / MAXB * 100) : 0) + '%"></i><s style="left:' + (SR.bondLv[1] / MAXB * 100) + '%"></s><s style="left:' + (SR.bondLv[2] / MAXB * 100) + '%"></s></span>' +
            '<small>' + (ev ? '親密度 ' + v : FIELD ? 'まだ開いていない' : 'イベント未定') + '</small>' +
            (!TRY ? '' : '<button class="btn mini" data-nav data-lo="lev" data-id="' + c + '">' + (ev ? '開いた（試し）→戻す' : 'イベント → 開いたことにする') + '</button>') +
            (ev && TRY ? '<button class="btn mini" data-nav data-lo="lbond" data-id="' + c + '">+20（試し）</button>' : '') + '</div>';
        }).join('') + '</div><div class="small">段1：イベント／段2：親密度' + SR.bondLv[1] + '／段3：親密度' + SR.bondLv[2] + '。連携技を1回使うと、いっしょに出した仲間それぞれ+' + SR.BOND_PER_USE + '。</div>';
      } else {
        var lks = Object.keys(SR.skills).filter(function (s) { return SR.isLink(s) && SR.skills[s].with.every(inMemK); });
        h += '<div class="clist">' + lks.map(function (s) {
          var a = SR.skills[s], got = G.hasLink(s);
          return '<div class="crow' + (got ? ' got' : '') + '" data-tip="' + s + '" data-tipwho="N" data-nav data-lo="sel" data-id="' + s + '"><b>' + SR.skillName(s) + '</b><span class="lk-f">' + faces(a) + '</span><span>' + (got ? '使える' : G.linkWhy(s)) + '</span></div>';
        }).join('') + '</div>';
      }
      h += '</div></div>';
    } else {
      var L0 = SR.loadout, mine0 = (lo.set && lo.set[id]) || [], cap0 = L0.cap(), used0 = L0.used(mine0);
      var pickP = lo.pick && SR.passives[lo.pick] && SR.pasOwner(lo.pick, id) ? lo.pick : (FIELD ? mine0.filter(function (s) { return SR.passives[s]; })[0] || null : null); /* まだ札を選んでいない時は、いま付けている最初のパッシブの説明を出しておく（右の紙が空のままにならない。2026-12-04 自動改善） */
      h += '<div class="bk-left"><div class="bk-full"><div class="row"><span class="small">コスト <b>' + used0 + '</b>/' + cap0 + (cap0 > 0 && cap0 <= 20 ? '<span class="pcpips" aria-hidden="true">' + Array.apply(null, Array(cap0)).map(function (_, i) { return '<i' + (i < used0 ? ' class="on"' : '') + '></i>'; }).join('') + '</span>' : '') /* 数だけでなく、粒の数で「あとどれだけ付けられるか」を見せる（2026-12-04） */ + (TRY ? '（序盤' + SR.passiveCap[1] + '・中盤' + SR.passiveCap[2] + '・終盤' + SR.passiveCap[3] + '）' : '') + '</span>' + /* 先の時期の上限は、遊ぶ人には出さない（序盤は情報を少なく。2026-11-30） */
        '<span class="small">プリセット：</span>' + ['standard', 'counter', 'chase'].map(function (k) { return '<button class="btn mini" data-nav data-lo="tpl" data-id="' + k + '">' + SR.kits[k].name + '</button>'; }).join('') + '</div><div class="bk-grid">' +
        Object.keys(SR.passives).filter(function (s) { return SR.pasOwner(s, id); }).map(function (s, i) { return [mine0.indexOf(s) >= 0 || G.hasP(id, s) ? 0 : 1, i, s]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }) /* 覚えている札（付けている・付けられる）を上、まだ覚えていない札を下に。付け外しで札が動かないよう、覚えている札どうしは元の順（2026-12-04） */.map(function (s) {
          var start = (SR.passiveStart[id] || []).indexOf(s) >= 0 || !!(SR.statPassive && SR.statPassive[s]), got = G.hasP(id, s), on = mine0.indexOf(s) >= 0, ap = SR.passives[s][1], over = !on && used0 + ap > cap0;
          return '<div class="node' + (on ? ' got' : got ? ' can' : ' lock') + (pickP === s ? ' picked' : '') + '"' + (!TRY && (!got || over) ? ' data-nav' : '') /* 中に押せるボタンの無い札は、札そのものへカーソル（779-771） */ + ' data-tip="' + s + '" data-tipwho="' + id + '"><b>' + SR.skillName(s) + '</b><span class="small">コスト' + (ap > 0 && ap <= 8 ? '<span class="pcpips nodep" role="img" aria-label="' + ap + '">' + Array.apply(null, Array(ap)).map(function () { return '<i class="on"></i>'; }).join('') + '</span>' : ap) /* 札のコストも、上の「コスト 5/8」と同じ金の粒で（数を読まなくても、どれだけ枠を使うか分かる。2026-12-04 自動改善） */ + (TRY ? (start ? '・最初から' : got ? '・覚えた（試し）' : '・イベントで覚える') : '') + '</span>' + (TRY || start || got || FIELD ? '' /* フィールドでは点線の札だけで「まだ」を見せる。覚え方は札を選ぶと右に出る（2026-12-05 自動改善） */ : '<span class="st ev">イベントで覚える</span>') + /* 遊ぶ人には、その人の技と同じ形の札 */
            (got ? '<button class="btn mini' + (on ? '' : ' primary') + '" data-nav data-lo="tog" data-cost="' + ap + '" data-id="' + s + '"' + (over ? ' disabled' : '') + '>' + (on ? '外す' : over ? 'コストが足りない' : '付ける') + '</button>' +
              (start || !TRY ? '' : '<button class="btn mini" data-nav data-lo="pas" data-id="' + s + '">覚えていないことにする</button>')
              : TRY ? '<button class="btn mini" data-nav data-lo="pas" data-id="' + s + '">覚えたことにする</button>' : '') + '</div>';
        }).join('') + '</div></div></div><div class="bk-side"><div class="sbody" id="bkPick">' + (pickP ? SR.skillCard(pickP, id) + bkLockNote(pickP, id) : '<div class="small bk-tip">札を押す（カーソルを合わせる）と、ここにくわしく出る。</div>') + '</div></div>';
    }
    return h + '</div>';
  }
  // メニューの「技の書」に、覚えられる星があることを知らせる
  function bookBadge() {
    var any = SR.baseSystems.some(function (s) { return SR.growth.canBuy(s); });
    var b = document.querySelector('.mbtn[data-page="book"]'); if (b) b.classList.toggle('new', any);
  }
  function drawLoadout() {
    var box = $('loadout');
    if (!lo.set) { lo.set = SR.loadout.load() || SR.loadout.fromKit('standard'); SR.loadout.prune(lo.set); SR.loadout.apply(lo.set); }
    var L = SR.loadout, cap = L.cap(), set = lo.set, id = lo.who, mine = set[id], useAp = L.used(mine);
    var h = '<div class="lo-tabs">';
    L.ids.forEach(function (c) {
      h += '<button class="btn lo-who' + (c === id ? ' sel' : '') + '" data-nav data-lo="who" data-id="' + c + '"><img class="lo-face" src="img/' + SR.img[c] + '_face.jpg?v=6" alt=""><span class="lo-nm">' + SR.names[c] +
        '<small>' + L.used(set[c]) + '/' + cap + '</small></span></button>'; /* パッシブの頁の札にも顔（技の書の上の札とそろえる。2026-12-04 自動改善） */
    });
    h += '</div>'; var tabs = h;
    h += '<div class="lo-head"><b>' + SR.names[id] + 'のパッシブ</b>　コスト <b>' + useAp + '</b> / ' + cap + '<span class="small">（上限は時期で増える：序盤' + SR.passiveCap[1] + '・中盤' + SR.passiveCap[2] + '・終盤' + SR.passiveCap[3] + '）</span>' +
      '<div class="bar k" style="height:10px"><i style="width:' + Math.min(100, useAp / cap * 100) + '%"></i></div></div>';
    h += '<div class="lo-eq">' + (mine.length ? mine.map(function (s) {
      return '<button class="btn" data-nav data-lo="del" data-id="' + s + '">' + s + ' <small>' + L.apOf(s) + '</small> ×</button>';
    }).join('') : '<span class="small">パッシブを付けていない</span>') + '</div>';
    var p = L.pool(id);
    function item(s, passive) {
      var on = mine.indexOf(s) >= 0, ap = L.apOf(s), lock = !SR.canLearn(null, id, s), over = lock || (!on && useAp + ap > cap);
      if (!passive) {   // 技はコストなし：覚えていれば全部使える
        var a0 = SR.skills[s], t0 = SR.typeBadge(s);
        if (a0.brave) t0 += '<span class="badge b-brk">ブレイク可</span>';
        if (a0.form) t0 += '<span class="badge b-form"><i class="sep sm"></i>' + SR.formNames[a0.form] + '</span>';
        if (a0.era > 1) t0 += '<span class="badge b-charge">' + (a0.era === 3 ? '終盤' : '中盤') + 'の技</span>';
        if (a0.phen) t0 += '<span class="badge b-sys">' + SR.phenText(a0.phen) + '</span>';
        if (lock) t0 += '<span class="badge b-risk">' + (SR.isCommon(s) ? '技の書のツリーで覚える' : 'サブクエスト・イベントで覚える') + '</span>';
        return '<div class="sk' + (lock ? ' locked' : ' on') + catClass(s) + '" data-tip="' + s + '" data-tipwho="' + id + '"><b>' + SR.skillName(s) + '</b><span class="c">' + (lock ? 'まだ使えない' : '使える') + '／MP' + a0.cost + '</span>' +
          (t0 ? '<div>' + t0 + '</div>' : '') + stLine(a0, !!SR.tunes[pick.tune].status) + '<span class="d">' + SR.describe(a0) + '</span></div>';
      }
      var desc = passive ? SR.passives[s][2] : SR.describe(SR.skills[s]);
      if (passive && lock) desc = '<b style="color:#ffb38a">サブクエスト・イベントで覚える</b>　' + desc;
      var a = SR.skills[s], tags = a ? SR.typeBadge(s) : '';
      if (a && a.brave) tags += '<span class="badge b-brk">ブレイク可</span>';
      if (a && a.form) tags += '<span class="badge b-form"><i class="sep sm"></i>' + SR.formNames[a.form] + '</span>';
      if (a && a.era > 1) tags += '<span class="badge b-charge">' + (a.era === 3 ? '終盤' : '中盤') + 'の技</span>';
      if (a && a.phen) tags += '<span class="badge b-sys">' + SR.phenText(a.phen) + '</span>';
      if (lock) tags += '<span class="badge b-risk">' + (SR.isCommon(s) ? '技の書のツリーで覚える' : 'サブクエスト・イベントで覚える') + '</span>';
      return '<button class="sk' + (on ? ' on' : '') + (lock ? ' locked' : '') + (a ? catClass(s) : ' t-pas') + '" data-nav data-lo="tog" data-id="' + s + '" data-tip="' + s + '" data-tipwho="' + id + '"' + (over ? ' disabled' : '') + '>' +
        '<b>' + SR.skillName(s) + '</b><span class="c">' + (on ? '装備中・' : '') + 'コスト' + ap + (a ? '／MP' + a.cost : '') + '</span>' +
        (tags ? '<div>' + tags + '</div>' : '') + (a ? stLine(a, !!SR.tunes[pick.tune].status) : '') + '<span class="d">' + desc + '</span></button>';
    }
    var order = function (a, b) { return ['skillAtk', 'skillDef', 'skillSup'].indexOf(SR.category(a)) - ['skillAtk', 'skillDef', 'skillSup'].indexOf(SR.category(b)); };
    var uni = p.act.filter(function (s) { return !SR.isCommon(s); }).sort(order);
    var com = p.act.filter(function (s) { return SR.isCommon(s); }).sort(order);
    var known = function (x, y) { return SR.canLearn(null, id, y) - SR.canLearn(null, id, x); };
    uni.sort(known); com.sort(known);
    if (p.pas.length) h += '<div class="grp">パッシブ（常に効く・コストで付ける）</div><div class="list">' + p.pas.map(function (s) { return item(s, true); }).join('') + '</div>';
    h += '<div class="grp">使える技：' + SR.uniqueName(id) + '（覚えた技は全部、戦闘で使える）</div><div class="list">' + uni.map(function (s) { return item(s, false); }).join('') + '</div>';
    if (com.length) h += '<div class="grp">使える技：' + SR.COMMON_NAME + '（技の書のツリーで覚える）</div><div class="list">' + com.map(function (s) { return item(s, false); }).join('') + '</div>';
    else if (id === 'N') h += '<div class="grp">' + SR.COMMON_NAME + '</div><div class="small">ナハトは魔法を使わない。この枠には、のちに「リンク」が入る予定。</div>';
    h += '<div class="row"><span class="small">パッシブのプリセット：</span>' + ['standard', 'counter', 'chase'].map(function (k) {
      return '<button class="btn" data-nav data-lo="tpl" data-id="' + k + '">' + SR.kits[k].name + '</button>';
    }).join('') + '<span class="small">選んだ内容は自動で保存されます</span></div>';
    if (box) box.innerHTML = h;   // 編成のページはなくした（技の書に一本化）
    var memB = SR.fieldCtx && SR.fieldCtx.members; /* 技の書の人の切り替えも、まだ仲間でない人は出さない（2026-12-01。メニューの一覧と同じ） */
    var bt = '<div class="lo-tabs">' + L.ids.filter(function (c) { return !memB || !memB.length || c === 'N' || memB.indexOf(c) >= 0; }).map(function (c) { return '<button class="btn lo-who' + (c === id ? ' sel' : '') + '" data-nav data-lo="who" data-id="' + c + '"><img class="lo-face" src="img/' + SR.img[c] + '_face.jpg?v=6" alt=""><span class="lo-nm">' + SR.names[c] + '<small>' + (c === 'N' ? '刀剣術のみ' : '重点：' + SR.growth.focus(c)) + '</small></span></button>' /* 札の左に顔（字を読まなくても、だれの技の書か分かる。2026-12-04 自動改善） */; }).join('') + '</div>';
    $('bookBox').innerHTML = bookHTML(id, bt);
    var c3 = document.getElementById('tree3d');
    if (c3 && lo.who === 'N') {
      var MATES = SR.LINK_MATES, lk = Object.keys(SR.skills).filter(function (s) { return SR.isLink(s); }), G2 = SR.growth;
      function bh(c) { if (!G2.linkEv(c)) return 0; var v = G2.bond(c); return v >= SR.bondLv[2] ? 3 : v >= SR.bondLv[1] ? 2 + (v - SR.bondLv[1]) / (SR.bondLv[2] - SR.bondLv[1]) : 1 + v / SR.bondLv[1]; }
      var lcnt = {}, lcap = {}, lfil = {}, LBL = {}, inMemL = function (c) { return !memB || !memB.length || memB.indexOf(c) >= 0; };
      MATES.forEach(function (c) { var ns = lk.filter(function (s) { return SR.skills[s].with.length === 1 && SR.skills[s].with[0] === c; }); var eraL = G2.era(); ns = ns.filter(function (s) { return eraL >= 3 || SR.skills[s].need[c] - 0.15 <= eraL + 1e-6; }); /* 数も柱も、魔法と同じく、いまの時期に見えている分だけ（2026-11-30 サニー「ナハトのリンクもほかのキャラの魔法と同じようなスキルツリーにして」） */ lcnt[c] = ns.filter(function (s) { return G2.hasLink(s); }).length + '/' + ns.length; lcap[c] = 3; lfil[c] = G2.linkOpen() ? bh(c) : 0; LBL[c] = inMemL(c) ? SR.names[c] : '？？？'; }); /* まだ仲間でない人の柱は、名前を出さない（序盤の連携技の柱に フレア・セレナ・リヒトと技の名前が見えていた。2026-12-05 自動改善） */
      SR.tree3d.mount(c3, { key: 'link', era: G2.era(), pillars: MATES, label: LBL, colors: { V: [255, 225, 74], F: [255, 122, 58], S: [127, 208, 255], L: [255, 243, 196] }, count: lcnt, cap: lcap, fill: lfil, sel: lo.sel, nodes: lk.map(function (s) {
        var a = SR.skills[s], mx = Math.max.apply(null, a.with.map(function (c) { return a.need[c]; }));
        return { id: s, label: a.with.every(inMemL) ? SR.skillName(s) : '？？？', sys: a.with[0], tier: mx, h: mx - 0.15, req: [], combo: a.with.length > 1 ? a.with : null, stat: false, state: G2.hasLink(s) ? 'got' : 'lock' }; }) },
        function (id) { lo.sel = id; lo.lside = 'detail'; SR.sound.se('tick'); drawLoadout(); });
    } else     if (c3 && lo.who !== 'N') {
      var eraNow = SR.growth.era(), cnt = {}; SR.baseSystems.forEach(function (s) { var ns = SR.ctree.filter(function (n) { return n.sys === s && (eraNow >= 3 || n.h <= eraNow + 1e-6); });   /* 数も、いまの時期に見えている星だけで数える（2026-11-30 サニー「循環0/9ってなに？」：序盤なのに中盤・終盤の分まで数えていた） */ cnt[s] = ns.filter(function (n) { return SR.growth.has(lo.who, n.id); }).length + '/' + ns.length; });
      var cap = {}, fil = {}; SR.baseSystems.forEach(function (s) { cap[s] = SR.growth.books(s); fil[s] = SR.growth.fill(lo.who, s); });
      SR.tree3d.mount(c3, { key: 'c:' + lo.who, era: SR.growth.era(), fav: SR.tree.start[lo.who], count: cnt, cap: cap, fill: fil, sel: lo.sel, nodes: SR.ctree.map(function (n) {
        return { id: n.id, label: SR.skillName(n.id), sys: n.sys, tier: n.tier, h: n.h, req: n.req, combo: n.combo, stat: !!n.stat, state: SR.growth.has(lo.who, n.id) ? 'got' : SR.growth.why(lo.who, n.id) ? 'lock' : 'can' }; }) },
        function (id) { lo.sel = id; lo.side = 'detail'; SR.sound.se('tick'); var pg = $('pg-book'), y = pg ? pg.scrollTop : 0; drawLoadout(); if (pg) pg.scrollTop = y; });
    }
    bookBadge();
  }
  $('title').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-lo]'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-lo'), id = b.getAttribute('data-id'), mine = lo.set[lo.who];
    if (act === 'who') { lo.who = id; lo.branch = null; lo.sel = null; }
    else if (act === 'del') mine.splice(mine.indexOf(id), 1);
    else if (act === 'tog') {
      var i = mine.indexOf(id);
      if (i >= 0) mine.splice(i, 1);
      else if (SR.loadout.used(mine) + SR.loadout.apOf(id) <= SR.loadout.cap()) mine.push(id);
    } else if (act === 'sel') { lo.sel = id; lo.side = 'detail'; lo.lside = 'detail'; }
    else if (act === 'btab') lo.btab = id;
    else if (act === 'side') lo.side = id;
    else if (act === 'lside') lo.lside = id;
    else if (act === 'pas') SR.growth.togglePas(lo.who, id);
    else if (act === 'view') lo.view = id;
    else if (act === 'wide') { lo.wide = id === '1'; try { localStorage.setItem('sr-book-wide', lo.wide ? '1' : ''); } catch (e) {} }
    else if (act === 'unsel') lo.sel = null;
    else if (act === 'rot') { SR.tree3d.turn(+id * 0.6); return; }
    else if (act === 'zoom') { SR.tree3d.zoomBy(+id); return; }
    else if (act === 'branch') { lo.branch = id; lo.sel = null; }
    else if (act === 'focus') SR.growth.setFocus(lo.who, id);
    else if (act === 'buy') { if (SR.growth.buy(id)) SR.sound.se('ok'); }
    else if (act === 'gexp') ['V', 'F', 'S', 'L'].forEach(function (w) { SR.growth.addExp(w, SR.growth.focus(w), 50); });
    else if (act === 'ggold') SR.growth.addGold(5000);
    else if (act === 'gall') SR.growth.unlockAll();
    else if (act === 'uniq') SR.growth.toggleU(lo.who, id);
    else if (act === 'lev') SR.growth.toggleLinkEv(id);
    else if (act === 'lbond') SR.growth.addBond(id, 20);
    else if (act === 'era') SR.growth.setEra(+id);
    else if (act === 'greset') SR.growth.reset();
    else if (act === 'tpl') lo.set = SR.loadout.fromKit(id);
    SR.loadout.prune(lo.set); SR.loadout.save(lo.set); SR.loadout.apply(lo.set);
    var keep = nav.idx; drawLoadout(); nav.idx = keep; nav.paint();
  });
  $('title').addEventListener('toggle', function (ev) { if (ev.target.classList && ev.target.classList.contains('book')) lo.open = ev.target.open; }, true);
  var DIFF = { normal: 1, swarm: 1, shellSwift: 2, casters: 2, elements: 2, boss: 3, fireResist: 4, aoe: 5, twins: 5 };
  function choiceButtons(box, list, key) {
    box.innerHTML = '';
    Object.keys(list).forEach(function (k) {
      var b = document.createElement('button');
      b.className = 'btn choice' + (pick[key] === k ? ' sel' : '');
      b.setAttribute('data-nav', '');
      b.innerHTML = '<b>' + (FIELD && list[k].fname || list[k].name) + '</b><span class="small">' + (key === 'kit' ? kitNote(k) : (list[k].era ? '【' + ['', '序盤', '中盤', '終盤'][list[k].era] + '】' : '') + (FIELD && list[k].fnote || list[k].note)) + '</span>';
      if (key === 'enc') {
        var e = list[k], t0 = e.party && SR.enemyTypes[e.party[0]], img = e.img || (e.imgs && e.imgs[0]) || (e.config && e.config.img) || (t0 && t0.img);
        var d = DIFF[k] || 0, pips = '', best = 0, rl = SR.recLv && SR.recLv[k];
        var avgLv = SR.level ? ['N', 'V', 'F', 'S', 'L'].reduce(function (s, id) { return s + SR.level.lv(id); }, 0) / 5 : 1;   // 5人の平均Lv
        for (var i = 0; i < 5; i++) pips += '<i class="' + (i < d ? 'on' : '') + '"></i>';
        try { best = (JSON.parse(SRS.getItem('sr-battle-best-v1')) || {})[e.name] || 0; } catch (x) {}
        b.className += ' enc';
        b.innerHTML = (img ? '<img class="th" src="img/enemies/' + img + '.png" alt="">' : '<span class="th">？</span>') +
          '<span class="tx"><b>' + e.name + '</b><span class="meta">' + (e.era ? '<span class="badge b-form">' + ['', '序盤', '中盤', '終盤'][e.era] + '</span>' : '') +
          (rl ? '<span class="reclv' + (avgLv < rl ? ' low' : '') + '" title="推奨レベル＝敵のレベル">敵Lv ' + rl + '</span>' : '') +
          (d ? '<span>難しさ<span class="dp">' + pips + '</span></span>' : '') + (best ? '<span class="bestd">自己ベスト ' + best.toLocaleString() + '</span>' : '') +
          '</span><span class="small">' + e.note + '</span></span>';
      }
      b.onclick = function () { pick[key] = k; drawTitle(); };
      box.appendChild(b);
    });
  }
  // 2026-11-22 連戦：いまのHP・MP（次の通常戦へ引きつぐ）と「休む」
  function drawCarry() {
    var box = $('partyCarry'); if (!box || !SR.party) return;
    var c = SR.party.carry(), O = ['N', 'V', 'F', 'S', 'L'];
    var h = '<div class="pcar"><b class="pct">' + (c ? '連戦中' : '全回復') + '</b>' + O.map(function (id) {
      var x = c && c[id], hp = x ? (x.down ? 0 : x.hp) : 1;
      return '<span class="pcu' + (x && x.down ? ' down' : '') + '"><img src="img/' + SR.img[id] + '_face.jpg?v=6" alt=""><i class="hpb"><s style="width:' + Math.round(hp * 100) + '%"></s></i><em>' + (x && x.down ? '倒れている' : 'HP' + Math.round(hp * 100) + '%') + (x ? '・MP' + Math.round(x.mp) : '') + '</em></span>';
    }).join('') + '<button class="btn mini" data-nav data-rest' + (c ? '' : ' disabled') + '>休む（全回復）</button>' +
      '<span class="small">通常戦は連戦（HP・MP・倒れたままを引きつぐ）。ボス戦は回復してから始まる。</span></div>';
    // 2026-11-22 コロシアム：休めない連戦（いまのHP・MPとは別に、全回復から始まる）
    if (SR.COLO) h += '<div class="colosel"><b class="pct">コロシアム</b>' + Object.keys(SR.COLO).map(function (k) {
      var C = SR.COLO[k], bst = SR.coloBest.get(k);
      return '<button class="btn mini" data-nav data-colo="' + k + '"><b>' + C.name + '</b><span class="small">' + C.note + (bst ? '・記録' + bst + '勝' : '') + '</span></button>';
    }).join('') + '<span class="small">全回復から始まり、休めない。HP・MP・持ち物の残りを次の戦いへ引きつぐ。敵は平均Lvから強くなっていく。</span></div>';
    box.innerHTML = h;
  }
  var colo = null;   // コロシアムの途中経過
  $('title').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-colo]'); if (!b) return;
    var avg = ['N', 'V', 'F', 'S', 'L'].reduce(function (s, id) { return s + (SR.level ? SR.level.lv(id) : 1); }, 0) / 5;
    colo = { key: b.getAttribute('data-colo'), round: 0, wins: 0, carry: null, bag: SR.bag ? SR.bag.carry() : null, baseLv: Math.max(1, Math.round(avg)), done: false };
    SR.sound.se('ok'); start();
  });
  $('title').addEventListener('click', function (ev) { if (!ev.target.closest('[data-rest]') || !SR.party) return; SR.party.rest(); SR.sound.se('ok'); drawCarry(); nav.refresh(); });
  function drawTitle() {
    drawCarry();
    choiceButtons($('encChoices'), SR.encounters, 'enc');
    choiceButtons($('kitChoices'), SR.kits, 'kit');
    choiceButtons($('tuneChoices'), SR.tunes, 'tune');
    drawDev();
    var en = SR.encounters[pick.enc]; if ($('encNote')) $('encNote').textContent = en ? en.name + '：' + en.note + '（技の書で覚えた技と、付けたパッシブで戦う）' : '';
    requestAnimationFrame(fitPage);
    drawLoadout();
    nav.refresh();
  }
  $('startBtn').onclick = start;
  // 開発用：育ちの数字（設定ページ）
  function drawDev() {
    var box = $('devBox'); if (!box) return;
    box.innerHTML = Object.keys(SR.growthDefaults).map(function (k) {
      var v = SR.growthCfg[k], d = SR.growthDefaults[k];
      return '<label class="devi"><span>' + SR.growthLabels[k] + (v !== d ? '<small>（はじめ ' + d + '）</small>' : '') + '</span>' +
        '<input type="number" step="' + (k === 'loseMul' ? '0.1' : '1') + '" min="0" data-dev="' + k + '" value="' + v + '"></label>';
    }).join('') + '<div class="row"><button class="btn mini" data-nav data-devreset>はじめの数字に戻す</button></div>';
  }
  $('title').addEventListener('change', function (ev) {
    var t = ev.target; if (!t.hasAttribute || !t.hasAttribute('data-dev')) return;
    SR.setGrowthCfg(t.getAttribute('data-dev'), parseFloat(t.value)); drawDev(); bookBadge();
  });
  $('title').addEventListener('click', function (ev) { if (ev.target.closest('[data-devreset]')) { SR.resetGrowthCfg(); drawDev(); } });
  // ---- ページは画面に収める（スクロールしない）。どうしても入らないときだけ少し縮め、それでも無理ならスクロール ----
  function fitPage() {
    var p = $('title').getAttribute('data-page'), pg = document.getElementById('pg-' + p); if (!pg) return;
    var b = pg.querySelector('.mbody'); if (!b) return;
    b.style.zoom = ''; b.classList.remove('scroll');
    if (p === 'help') paginateHelp();
    var need = b.scrollHeight, have = b.clientHeight;
    if (need > have + 2) {
      /* 指で押す画面では縮めずにスクロール（2026-12-01：667×375 で設定の切りかえが 0.72 倍に縮んで 17px になり、押しにくかった） */
      if (p !== 'help' && window.matchMedia && matchMedia('(pointer: coarse)').matches) { b.classList.add('scroll'); return; }
      var z = Math.max(0.72, have / need); b.style.zoom = z;
      if (b.scrollHeight * z > b.clientHeight * z + 2 && z === 0.72) b.classList.add('scroll');
    }
  }
  // 遊び方：項目を、画面に入る分ずつのページに分ける
  var helpPage = 0, helpToc = false;   // helpToc：目次を開いている（昼の案15・provisional）
  // 遊び方：アイコンの説明一覧（現象・状態・しるし）。絵は戦闘と同じもの
  function buildIconHelp(box) {   // box：戦闘中の説明の窓（ページに分けない）
    var ul = box || document.querySelector('#pg-help .rules'); if (!ul || ul.querySelector('.ichelp')) return;
    function row(icon, name, fx) { return '<div class="ic"><span class="ici">' + icon + '</span><b>' + name + '</b>' + (fx ? '<small>' + fx + '</small>' : '') + '</div>'; }
    var PH = { '炎': '燃やす', '雷': '電気を走らせる', '冷気': '冷やす・凍らせる', '光': 'まぶしい光', '衝撃': 'ぶつける力', '斬撃': '刀や剣で斬る', '貫通': '突き通す', '強撃': '重い一撃' };
    var MK = [['brk', 'ブレイク', 'ブレイクゲージが0になって崩れた／技の札ではブレイクできる技'], ['push', 'あと一押し', 'ブレイクゲージが1。ブレイクできる技で崩せる'], ['charge', '溜め', '次の番に大技が来る'], ['big', '大技', '強い攻撃が来る。ブレイクで止められる'],
      ['open', 'すき', '大技のあと。ブレイクゲージが削れやすい'], ['press', '重圧', 'ブレイクゲージの回復が少なくなる'], ['shield', '防御', '受けるダメージが半分'], ['guard', '防護', 'ダメージを減らす守り'], ['kguard', '気力防護', 'ブレイクゲージダメージを減らす守り'],
      ['exposed', '無防備', '受けるダメージ2倍・回復を受けない'], ['ember', '燃え尽き', '次の番は動けない'], ['pray', '守りの祈り', '反動や無防備を打ち消す'], ['aim', '照準', '次の攻撃のブレイクゲージ削りが増える'],
      ['star', 'ねらい目', '弱点を突ける・よく効く・急所を突ける'], ['down', '効きにくい', 'この相手にはHPダメージが少ない'], ['all', '全体', '敵全体（味方全体）に届く'], ['unk', '弱点？', 'まだ弱点がわからない（調べるでわかる）'], ['crack', '崩れ', 'ブレイクされた回数（数字）。最大ブレイクゲージが減り、受けるダメージが増える']];
    // 1ページに4つずつ（スマホの横画面でも読める大きさのまま）
    var h = '';
    function group(title, rows) {
      var per = box ? 99 : 4;
      for (var i = 0; i < rows.length; i += per) {
        var n = Math.ceil(rows.length / per), part = n > 1 ? '（' + (i / per + 1) + '/' + n + '）' : '';
        h += '<li class="ichelp"><b>' + title + part + '</b><div class="icgrid">' + rows.slice(i, i + per).join('') + '</div></li>';
      }
    }
    group('アイコン：現象（暗い丸に色の形）', Object.keys(PH).map(function (p) { return row(SR.phenIcon(p), p, PH[p]); }));
    group('アイコン：状態（色で塗った丸に白い形）', SR.statusOrder.map(function (s) { return row(SR.statusIcon(s), SR.statuses[s].name, SR.statuses[s].fx); }));
    group('アイコン：しるし', MK.map(function (m) { return row(SR.markIcon(m[0], m[1]), m[1], m[2]); }));
    group('アイコン：枠の色', [row('<span class="badge b-weak icw">' + SR.statusIcon('burn') + '</span>', '赤い輪の状態（弱点）', 'その敵の弱点。この状態にするとブレイクゲージが大きく削れる'),
      row(SR.phenIcon('炎', 'kp'), '赤い輪の現象（急所）', 'その敵の急所。この現象の技でブレイクゲージが多く削れる'),
      row('<span class="stexp">' + SR.statusIcon('burn') + '</span>', '金の枠の状態', 'その状態の相手に、威力が上がる技（技の札）')]);
    group('アイコン：相性（相手を選ぶとき）', [row(SR.affIcon('衝撃', true), '上向きの三角', 'その現象に弱い。HPダメージがよく効く'),
      row(SR.affIcon('冷気', false), '下向きの三角', 'その現象に強い。HPダメージが効きにくい')]);
    ul.insertAdjacentHTML('beforeend', h);
  }
  function paginateHelp() {
    var ul = document.querySelector('#pg-help .rules'); if (!ul) return;
    buildIconHelp();
    var items = Array.prototype.slice.call(ul.children), pager = document.getElementById('hpager');
    if (!pager) { pager = document.createElement('div'); pager.id = 'hpager'; pager.className = 'hpager'; ul.parentNode.insertBefore(pager, ul.nextSibling); }
    items.forEach(function (li) { li.style.display = ''; });
    var toc0 = document.getElementById('htoc'); if (toc0) toc0.style.display = 'none'; ul.style.visibility = ''; ul.style.position = '';   // 測る前に、目次を閉じた形にもどす（開いたままだと高さがちがって1ページになった）
    if (!pager.innerHTML) pager.innerHTML = '<button class="btn mini">前へ</button><span class="small">1 / 1</span><button class="btn mini">次へ</button>';   // 高さを先に決める
    var room = ul.clientHeight - 12, pages = [[]], hsum = 0;
    var top0 = items.length ? items[0].offsetTop : 0;
    items.forEach(function (li) { var bottom = li.offsetTop + li.offsetHeight - top0; if (pages[pages.length - 1].length && bottom > room) { pages.push([]); top0 = li.offsetTop; } pages[pages.length - 1].push(li); });
    helpPage = Math.max(0, Math.min(helpPage || 0, pages.length - 1));   /* 数でないページは1ページ目に */
    items.forEach(function (li) { li.style.display = pages[helpPage].indexOf(li) >= 0 ? '' : 'none'; });
    // 目次：ページごとに、そのページの項目の名前（各項目の最初の太字）を並べ、押すとそのページへ
    var toc = document.getElementById('htoc');
    if (!toc) { toc = document.createElement('ol'); toc.id = 'htoc'; toc.className = 'htoc'; ul.parentNode.insertBefore(toc, ul); }
    var name = function (li) { var b = li.querySelector('b'); var t = (b ? b.textContent : li.textContent).replace(/\s+/g, '').replace(/（[^）0-9][^）]*）/g, ''); return t.length > 13 ? t.slice(0, 12) + '…' : t; };
    toc.innerHTML = pages.map(function (p, i) { var ns = p.map(name).filter(function (t, k, a) { return t && a.indexOf(t) === k; }); return '<li><button class="hto' + (i === helpPage ? ' cur' : '') + '" data-nav data-htoc="' + i + '"><span>' + (i + 1) + '</span>' + ns.slice(0, 3).join('・') + (ns.length > 3 ? '…' : '') + '</button></li>'; }).join('');
    toc.style.display = helpToc ? '' : 'none'; ul.style.visibility = helpToc ? 'hidden' : ''; ul.style.position = helpToc ? 'absolute' : '';
    pager.innerHTML = '<button class="btn mini" data-nav data-help="-1"' + (helpPage && !helpToc ? '' : ' disabled') + '>前へ</button><button class="btn mini' + (helpToc ? ' on' : '') + '" data-nav data-htocbtn>目次</button><span class="small">' + (helpPage + 1) + ' / ' + pages.length + '</span><button class="btn mini" data-nav data-help="1"' + (helpPage < pages.length - 1 && !helpToc ? '' : ' disabled') + '>次へ</button>';
  }
  $('title').addEventListener('click', function (ev) {
    // 遊び方の本のページ送りも、メニューのページと同じ紙のめくりで（昼の案15の残り。2026-11-29）：いまのページを写してから中身を替え、写しをめくる。動きを少なくの設定では、すぐ替える
    var helpLeaf = function (back) { var calm = document.body.classList.contains('calm-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches); if (!calm && SR.leafTurn) SR.leafTurn('pg-help', 'pg-help', back); };
    var t = ev.target.closest('[data-htoc]'); if (t) { var to = +t.getAttribute('data-htoc'); helpLeaf(false); helpPage = to; helpToc = false; paginateHelp(); nav.refresh(); return; }
    if (ev.target.closest('[data-htocbtn]')) { helpToc = !helpToc; paginateHelp(); nav.refresh(); return; }
    var b = ev.target.closest('#hpager [data-help]'); if (!b || b.disabled) return; var dv = +b.getAttribute('data-help');   /* 遊び方の本の「前へ・次へ」だけ（町の地図も data-help に説明の字を持つので、前は「地図で見る」を押すとページが NaN になって止まった。2026-12-01） */ helpLeaf(dv < 0); helpPage += dv; paginateHelp(); nav.refresh(); });
  window.addEventListener('resize', function () { if (!$('title').classList.contains('hidden')) fitPage(); });
  // ---- メニュー画面：ページの切り替え ----
  // ---- 開発者設定：レベル・お金・スキルの経験値・親密度 ----
  var devTab = 'lv';
  function drawDevMenu() {
    var box = $('devMenu'); if (!box) return;
    var G = SR.growth, O = ['N', 'V', 'F', 'S', 'L'], SYS = SR.baseSystems, MAXE = Math.round(SR.cumExp(3));
    function face(id) { return '<span class="dvf"><img src="img/' + SR.img[id] + '_face.jpg?v=6" alt=""></span><b class="dvn">' + SR.names[id] + '</b>'; }
    var h = '<div class="row dvtabs">' + [['lv', 'レベル'], ['gold', 'お金'], ['exp', 'スキルの経験値'], ['bond', '親密度（連携技）']].map(function (t) {
      return '<button class="btn mini' + (devTab === t[0] ? ' sel' : '') + '" data-nav data-dv="tab" data-id="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</div><div class="dvbody">';
    if (devTab === 'lv') {
      h += O.map(function (id) {
        var i = SR.level.info(id);
        return '<div class="dvr">' + face(id) + '<span class="dvl">Lv</span><input type="number" min="1" max="' + SR.LV_MAX + '" value="' + i.lv + '" data-dvi="lv" data-id="' + id + '">' +
          '<button class="btn mini" data-nav data-dv="lv" data-id="' + id + '" data-v="-1">-1</button><button class="btn mini" data-nav data-dv="lv" data-id="' + id + '" data-v="1">+1</button><button class="btn mini" data-nav data-dv="lv" data-id="' + id + '" data-v="10">+10</button>' +
          '<button class="btn mini" data-nav data-dv="lvset" data-id="' + id + '" data-v="1">Lv1に</button><button class="btn mini" data-nav data-dv="lvset" data-id="' + id + '" data-v="' + SR.LV_MAX + '">最大</button>' +
          '<button class="btn mini' + (SR.limitBreak.has(id) ? ' sel' : '') + '" data-nav data-dv="lb" data-id="' + id + '">限界突破 ' + (SR.limitBreak.has(id) ? 'あり' : 'なし') + '</button>' +
          '<small>次のLvまで ' + (i.next ? i.next - i.cur : '－') + '　ダメージ・HPの倍率 ×' + (Math.round(SR.lvScale(i.lv) * 10) / 10) + '</small></div>';
      }).join('') + '<div class="small dvnote">同じLv同士で、1回のダメージがだいたい Lv1→100・Lv10→1000・Lv30→6000・Lv50→9999。1回のダメージは9999まで。限界突破（Lv51あたりのサブクエのごほうび）を持つと、上限が外れる。</div><div class="row"><button class="btn mini" data-nav data-dv="lvall" data-v="1">全員 Lv1 に</button><button class="btn mini" data-nav data-dv="lvall" data-v="10">全員 Lv10 に</button><button class="btn mini" data-nav data-dv="lvall" data-v="' + SR.LV_MAX + '">全員 最大に</button></div>';
    } else if (devTab === 'gold') {
      h += '<div class="dvr"><b class="dvn">お金</b>' + SR.moneyHTML(G.gold()) + '</div>' +
        '<div class="dvr"><b class="dvn">銅貨で</b><input type="number" min="0" value="' + G.gold() + '" data-dvi="gold" class="wide"><button class="btn mini" data-nav data-dv="goldset" data-v="0">0にする</button></div>' +
        '<div class="dvr dvcoins">' + SR.COINS.slice().reverse().map(function (c) {
          return '<span class="dvcn">' + SR.coinSVG(c) + '<b>' + c.name + '</b><button class="btn mini" data-nav data-dv="gold" data-v="-' + c.n + '">-1</button><button class="btn mini" data-nav data-dv="gold" data-v="' + c.n + '">+1</button></span>';
        }).join('') + '</div>' +
        '<div class="small dvnote">お金は「銅貨何枚ぶんか」で数えて、見せるときに6種類へ分ける。銅貨→大銅貨→銀貨→大銀貨→金貨→大金貨は、となり同士が10枚ずつ（世界設定 §41）。</div>';
    } else if (devTab === 'exp') {
      h += '<div class="dvgrid"><span></span>' + SYS.map(function (s) { return '<b class="dvh">' + s + '<small>本：' + SR.bookTier[G.books(s)] + '</small></b>'; }).join('') + '<span></span>';
      ['V', 'F', 'S', 'L'].forEach(function (id) {
        h += '<span class="dvw">' + face(id) + '</span>' + SYS.map(function (s) {
          var e = G.exp(id, s);
          return '<span class="dvc"><input type="number" min="0" max="' + MAXE + '" step="10" value="' + e + '" data-dvi="exp" data-id="' + id + '" data-s="' + s + '"><i class="dvbar"><s style="width:' + Math.min(100, e / MAXE * 100) + '%"></s></i></span>';
        }).join('') + '<span class="dvb"><button class="btn mini" data-nav data-dv="exp0" data-id="' + id + '">0</button><button class="btn mini" data-nav data-dv="expmax" data-id="' + id + '">最大</button></span>';
      });
      h += '<span class="dvw"><b class="dvn">本</b></span>' + SYS.map(function (s) {
        return '<span class="dvc dvbk">' + [1, 2, 3].map(function (t) { return '<button class="btn mini' + (G.books(s) === t ? ' sel' : '') + '" data-nav data-dv="book" data-s="' + s + '" data-v="' + t + '">' + SR.bookTier[t] + '</button>'; }).join('') + '</span>';
      }).join('') + '<span></span></div><div class="small dvnote">経験値の最大は ' + MAXE + '（上級の終わり）。本の段より上の経験値は、本を持つまで柱に色がつかない。</div>';
    } else {
      h += SR.LINK_MATES.map(function (c) {
        var ev = G.linkEv(c);
        return '<div class="dvr">' + face(c) + '<button class="btn mini' + (ev ? ' sel' : '') + '" data-nav data-dv="lev" data-id="' + c + '">' + (ev ? 'イベント済み' : 'イベントまだ') + '</button>' +
          '<span class="dvl">親密度</span><input type="number" min="0" max="' + (SR.bondLv[2] + 20) + '" step="10" value="' + G.bond(c) + '" data-dvi="bond" data-id="' + c + '"><span class="dvl">段' + G.bondLvOf(c) + '</span>' +
          '<button class="btn mini" data-nav data-dv="bondset" data-id="' + c + '" data-v="' + SR.bondLv[1] + '">段2に</button><button class="btn mini" data-nav data-dv="bondset" data-id="' + c + '" data-v="' + SR.bondLv[2] + '">段3に</button></div>';
      }).join('') + '<div class="small dvnote">連携技は終盤から。時期は' + (FIELD ? '開発者の窓' : '技の書の上') + 'で変えられる（いま：' + SR.eraName[G.era()] + '）。</div>';
    }
    box.innerHTML = h + '</div>';
  }
  $('title').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-dv]'); if (!b) return;
    var a = b.getAttribute('data-dv'), id = b.getAttribute('data-id'), v = +b.getAttribute('data-v'), s = b.getAttribute('data-s'), G = SR.growth;
    if (a === 'tab') devTab = id;
    else if (a === 'lv') SR.level.setLv(id, SR.level.lv(id) + v);
    else if (a === 'lvset') SR.level.setLv(id, v);
    else if (a === 'lvall') ['N', 'V', 'F', 'S', 'L'].forEach(function (w) { SR.level.setLv(w, v); });
    else if (a === 'lb') SR.limitBreak.set(id, !SR.limitBreak.has(id));
    else if (a === 'gold') G.setGold(G.gold() + v);
    else if (a === 'goldset') G.setGold(v);
    else if (a === 'exp0') SR.baseSystems.forEach(function (x) { G.setExp(id, x, 0); });
    else if (a === 'expmax') SR.baseSystems.forEach(function (x) { G.setExp(id, x, SR.cumExp(3)); });
    else if (a === 'book') G.setBook(s, v);
    else if (a === 'lev') G.toggleLinkEv(id);
    else if (a === 'bondset') G.setBond(id, v);
    SR.sound.se('tick'); drawDevMenu(); nav.refresh();
  });
  $('title').addEventListener('change', function (ev) {
    var t = ev.target; if (!t.hasAttribute || !t.hasAttribute('data-dvi')) return;
    var k = t.getAttribute('data-dvi'), id = t.getAttribute('data-id'), v = +t.value, G = SR.growth;
    if (k === 'lv') SR.level.setLv(id, v);
    else if (k === 'gold') G.setGold(v);
    else if (k === 'exp') G.setExp(id, t.getAttribute('data-s'), v);
    else if (k === 'bond') G.setBond(id, v);
    drawDevMenu(); nav.refresh();
  });
  // 今の育ち・装備で戦いを始めたときの仲間（メニューとステータスで使う）
  function partyNow() {
    var key = Object.keys(SR.encounters).find(function (k) { return !SR.encounters[k].random; });
    var T = new SR.Battle({ kit: pick.kit, encounter: key, tune: pick.tune, seed: 1 }), O = ['N', 'V', 'F', 'S', 'L'];
    return { T: T, list: T.heroes.slice().sort(function (a, b) { return O.indexOf(a.id) - O.indexOf(b.id); }) };
  }
  function lvBar(id) {
    var i = SR.level.info(id);
    return '<span class="lvb"><i style="width:' + (i.next ? Math.round(i.cur / i.next * 100) : 100) + '%"></i></span><small>' + (i.next ? '次のLvまで ' + (i.next - i.cur) : 'Lv最大') + '</small>';
  }
  /* いまのHP・MP（2026-12-01）：ふつうの戦いは HP・MP を引きつぐ。引きつぎ中は「いま / 最大」、倒れていれば 0。
     保存から読み直す（先に読んでおいたメニューでは、SR.party が戦う前のままだった）。
     2026-12-05 自動改善：メニューの最初の頁も同じ数にした（ステータスは 381 / 500 なのに、メニューは「HP 500」で、けがが見えなかった） */
  function nowStats() {
    var carried = null; try { carried = JSON.parse(SRS.getItem('sr-battle-party-v1')); } catch (e) { carried = SR.party && SR.party.carry(); }
    return {
      mp: function (u) { var x = carried && carried[u.id]; return x && x.mp != null ? Math.max(0, Math.min(Math.round(u.maxMp), Math.round(x.mp))) + ' / ' + Math.round(u.maxMp) : String(Math.round(u.maxMp)); },
      hp: function (u) { var x = carried && carried[u.id]; if (!x) return String(Math.round(u.maxHp)); var r = x.down ? 0 : x.hp; return (r <= 0.3 ? '<i class="hpl">' + Math.round(r * u.maxHp) + '</i>' : Math.round(r * u.maxHp)) + ' / ' + Math.round(u.maxHp); }   /* 3割以下・倒れている時は、いまの数を赤茶に（2026-12-05 自動改善：だれを休ませるか、ひと目で） */
    };
  }
  // メニュー：左に仲間、右にコマンド
  function drawMenu() {
    var box = $('menuParty'); if (!box) return;
    var P; try { P = partyNow(); } catch (e) { box.innerHTML = ''; return; }
    var N = nowStats(), mem = SR.fieldCtx && SR.fieldCtx.members; /* フィールドから ?members=NV で開いたら、まだ仲間でない人は出さない（2026-12-01 第1章は二人だけ。戦いの engine.js と同じ決め方） */
    box.innerHTML = P.list.filter(function (u) { return !mem || !mem.length || u.id === 'N' || mem.indexOf(u.id) >= 0; }).map(function (u) {
      var front = u.pos < 3;
      return '<div class="rpm' + (front ? '' : ' res') + '"' + (FIELD ? ' data-nav data-member="' + u.id + '" role="button" tabindex="0" aria-label="' + u.name + 'のステータス"' : '') + '><div class="rpf"><img src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></div>' +
        '<div class="rpn"><b>' + u.name + '</b><span>' + SR.uniqueName(u.id) + (front ? '' : '・控え') + '</span></div>' +
        '<div class="rpl"><em>Lv</em><b>' + (u.lv || 1) + '</b></div>' +
        '<div class="rpx">' + lvBar(u.id) + '</div>' +
        '<div class="rps"><span class="hp">HP <b>' + N.hp(u) + '</b></span><span class="k">ブレイクゲージ <b>' + Math.round(u.maxK) + '</b></span><span class="m">MP <b>' + N.mp(u) + '</b></span></div></div>';
    }).join('');
    /* 仲間の下：今いる所の絵はがき（779-802。字は足さない。いる所の名前は右にある） */
    if (FIELD) { var shot = null; try { shot = parent.SR_HERE_SHOT; } catch (e) { shot = null; } if (shot) shot.then(function (u) { if (!u) return; var old = box.querySelector('.hereph'); if (old) old.remove(); var d = document.createElement('div'); d.className = 'hereph'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = '<img alt="">'; d.firstChild.src = u; box.appendChild(d); }); }
    var G = SR.growth, info = $('menuInfo');
    var hereT = ''; if (FIELD) try { hereT = (parent.document.getElementById('map-title') || {}).textContent || ''; } catch (e) { hereT = ''; } /* メニューにも、いまいる所（フィールドの左上の地名と同じ。2026-12-04 自動改善） */
    var mHere = document.getElementById('mHere'); if (mHere) { mHere.textContent = hereT.indexOf('・') > 0 ? hereT.slice(hereT.indexOf('・') + 1) : hereT; mHere.hidden = !hereT; } /* 低い画面（スマホ横）は右の列の「いる所」を出さないので、上の帯に短く（町の名前は外す。2026-12-04 自動改善：指で遊ぶ時は左上の地名も出ないので、どこにいるかが見えなかった） */
    if (info) info.innerHTML = (hereT ? '<div class="here"><span>いる所</span><b>' + hereT.replace(/[&<>]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]; }) + '</b></div>' : '') + '<div><span>お金</span><b>' + SR.moneyHTML(G.gold()) + '</b></div>' + (FIELD ? '' : '<div><span>時期</span><b>' + SR.eraName[G.era()] + '</b></div>');
  }
  // ステータス：今の育ち・装備で戦いを始めたときの数字を見せる
  function drawStatus() {
    var N = nowStats(), mpNow = N.mp, hpNow = N.hp;
    var box = $('statusBox'); if (!box) return;
    var key = Object.keys(SR.encounters).find(function (k) { return !SR.encounters[k].random; });
    var T; try { T = new SR.Battle({ kit: pick.kit, encounter: key, tune: pick.tune, seed: 1 }); } catch (e) { box.innerHTML = '<div class="small">読み込めなかった</div>'; return; }
    var G = SR.growth, ORD = ['N', 'V', 'F', 'S', 'L'];
    // 2026-11-22 サニー：1人ずつ、普通の立ち絵を大きく。左の顔で切りかえる
    var sel = null; try { sel = sessionStorage.getItem('sr-status-sel'); } catch (e) {}
    if (ORD.indexOf(sel) < 0) sel = 'N';
    var prev = box.getAttribute('data-sel'); box.setAttribute('data-sel', sel);
    box.className = 'stview t-' + sel + (prev === sel ? ' still' : '');   // 同じ人のまま描き直す（Lv+1など）ときは登場の動きをしない
    var heroes = T.heroes.slice().sort(function (a, b) { return ORD.indexOf(a.id) - ORD.indexOf(b.id); });
    var picks = heroes.map(function (u) { return '<button class="' + (u.id === sel ? 'on' : '') + '" data-nav data-stsel="' + u.id + '" aria-label="' + u.name + '"><img src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></button>'; }).join('');
    var me = heroes.filter(function (u) { return u.id === sel; })[0] || heroes[0];
    var ROMA = { N: 'NACHT', V: 'VOLT', F: 'FLARE', S: 'SERENA', L: 'LICHT' }, src = 'img/' + SR.img[me.id] + '_stand.webp?v=5', motes = '';
    for (var mi = 0; mi < 14; mi++) motes += '<i style="left:' + (8 + (mi * 37) % 84) + '%;animation-delay:' + (-(mi * 0.83) % 6).toFixed(2) + 's;animation-duration:' + (5 + (mi * 7) % 4) + 's"></i>';
    box.innerHTML = '<div class="stpick">' + picks + '</div><div class="stfig s-' + me.id + '">' +
      '<div class="stroma" data-n="' + ROMA[me.id].length + '">' + ROMA[me.id] + '</div><div class="strune"><i></i><i></i><i></i></div><div class="stmotes">' + motes + '</div>' +
      '<img src="' + src + '" alt=""><div class="stsweep" style="-webkit-mask-image:url(' + src + ');mask-image:url(' + src + ')"></div></div>' + [me].map(function (u) {
      var w = SR.weapons[u.id], own = Object.keys(SR.skills).filter(function (s) { return SR.skills[s].owner === u.id; });
      var nU = own.filter(function (s) { return G.hasU(u.id, s); }).length;
      var nM = u.id === 'N' ? 0 : SR.ctree.filter(function (n) { return SR.skills[n.id] && G.has(u.id, n.id); }).length;
      var nL = u.id === 'N' ? Object.keys(SR.skills).filter(function (s) { return SR.isLink(s) && G.hasLink(s); }).length : 0;
      var pas = T.passivesOf(u).map(SR.skillName); if (u.limitBreak) pas.push(SR.LIMIT_BREAK.name);
      return '<div class="stc stinfo"><div class="sn">' + u.name + '</div>' +
        '<div class="slv"><em>Lv</em><b>' + (u.lv || 1) + '</b></div><div class="sxp">' + lvBar(u.id) + '</div><div class="sw">' + (w ? w.name + '・' + w.phen : '') + '</div><div class="sk2">' + SR.uniqueName(u.id) + '</div>' +
        '<dl><dt class="hp">HP</dt><dd>' + hpNow(u) + '</dd><dt class="k">ブレイクゲージ</dt><dd>' + Math.round(u.maxK) + '</dd><dt class="m">MP</dt><dd>' + mpNow(u) + '</dd><dt>素早さ</dt><dd>' + Math.round(u.speed || 0) + '</dd></dl>' +
        '<div class="sp"><b>' + SR.uniqueName(u.id) + '</b> ' + nU + '／' + own.length + (u.id === 'N' ? '　<b>' + SR.LINK_NAME + '</b> ' + nL : '　<b>' + SR.COMMON_NAME + '</b> ' + nM) + '<br><b>パッシブ</b> ' + (pas.length ? pas.join('・') : 'なし') + '</div>' + (!FIELD || document.body.classList.contains('fdev-win') ? '<button class="btn mini" data-nav data-lvup="' + u.id + '">Lv+1（試し）</button>' : '') + '</div>'; /* 試しの Lv+1 は開発者だけ（2026-11-30 サニー「開発者だけに出す」に合わせて） */
    }).join('');
  }
  // 2026-11-22 アイテム：持ち物・店で買う・素材から作る（作るほうが安い）
  /* 店（2026-11-30 サニー「店でだけにする」→「お店は作ってね」）：町の店の人と話し終えると、フィールドが sr-shop を送ってくる。そのあいだだけ、持ち物のページが店になって買う・作るが出る */
  var shopOpen = null, popItem = null;
  var shopAt = 0;
  window.addEventListener('message', function (ev) { if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'sr-shop') return; var dd = ev.data; shopAt = performance.now(); shopOpen = { name: String(dd.name || '店'), buy: Array.isArray(dd.buy) ? dd.buy : null, craft: Array.isArray(dd.craft) ? dd.craft : null, sign: dd.sign || null, who: String(dd.who || ''), id: String(dd.id || ''), lines: dd.lines || {}, say: '' }; goPage('items'); setTimeout(function () { var it = nav.items(), i = it.findIndex(function (b) { return b.hasAttribute('data-itbuy') && !b.hasAttribute('data-off'); }); if (i < 0) i = it.findIndex(function (b) { return b.hasAttribute('data-itbuy') || b.hasAttribute('data-itcraft'); }); if (i >= 0) { nav.idx = i; if (dd.kbd) document.body.classList.add('kbd'); /* キーで店を開いた時は、はじめからカーソルを見せる（779-773） */ nav.paint(it); } }, 40); }); /* 店を開いたら、カーソルは最初に買える品の「買う」から（2026-11-30 キー・コントローラーで確かめて） */ /* buy・craft：その店で買える・作れる品（無ければ全部）。lines：買えた・作れたときの店の人のひとこと（2026-11-30 シナリオ室） */
  /* 店の場面（2026-12-17 779-797）：品の下のあいた所に、台の向こうの店の人と店の棚。買えた・足りない時の言葉は、顔から出る吹き出しで（サニー「字だけだと気づけない」2026-12-01）。絵は町の店の中と同じ物。せまい画面では出さず、言葉は前のままお金の横に */
  var SHOP_SCENE = { general: { keeper: 'life-keeper-grete', left: 'shared_household_shelf', right: 'shared_crates' }, herb: { keeper: 'life-keeper-berta', left: 'herb_bottle_shelf', right: 'shared_sacks' } };
  function drawShopScene() {
    var bd = document.querySelector('#pg-items .mbody'); if (!bd) return;
    var sc = document.getElementById('shopScene'), S = FIELD && shopOpen && SHOP_SCENE[shopOpen.id];
    if (!S) { if (sc) sc.remove(); return; }
    var D = '../assets/interiors/district/', im = function (c, n) { return '<img class="' + c + '" src="' + D + n + '.webp" alt="">'; };
    if (!sc || sc.getAttribute('data-shop') !== shopOpen.id) {
      if (sc) sc.remove(); sc = document.createElement('div'); sc.id = 'shopScene'; sc.setAttribute('data-shop', shopOpen.id);
      sc.innerHTML = im('ss-left', S.left) + im('ss-right', S.right) + '<i class="ss-who" style="background-image:url(../assets/characters/' + S.keeper + '/art-idle.webp)"></i>' + im('ss-desk', 'counter_plain') + im('ss-bottles', 'shared_bottles') + im('ss-book', 'counter_ledger') + '<p class="ss-say" role="status" hidden></p>';
      bd.appendChild(sc);
    }
    var say = sc.querySelector('.ss-say'), who = sc.querySelector('.ss-who');
    say.hidden = !shopOpen.say; if (!shopOpen.say) return;
    say.textContent = ''; var nm = document.createElement('b'); nm.textContent = shopOpen.who; say.append(nm, shopOpen.say);
    [say, who].forEach(function (e) { e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }); /* 言うたびに、吹き出しがぽんと出て、店の人が小さくおじぎ */
  }
  /* 持ち物の頁の下：ナハトが荷物の箱にすわって、今持っている物を敷物に並べている（779-799）。数は5つまで並べる。字は足さない */
  var BAG_ART = { '薬草': 'item_herb', '霊水': 'item_spirit_water', '清め薬': 'item_cleanse', '気付け薬': 'item_revive' };
  function drawBagScene() {
    var bd = document.querySelector('#pg-items .mbody'); if (!bd) return;
    var sc = document.getElementById('bagScene'); if (!FIELD || shopOpen) { if (sc) sc.remove(); return; }
    if (!sc) {
      var D = '../assets/interiors/'; sc = document.createElement('div'); sc.id = 'bagScene'; sc.setAttribute('aria-hidden', 'true');
      sc.innerHTML = '<img class="bs-rug" src="' + D + 'district/shared_rug.webp" alt=""><img class="bs-box" src="' + D + 'district/shared_chest.webp" alt=""><img class="bs-who" alt="" hidden><img class="bs-lamp" src="' + D + 'mystery/lantern_hand.webp" alt=""><div class="bs-set"></div>';
      bd.appendChild(sc);
      try { parent.SR_SIT_ART().then(function (u) { var w = sc.querySelector('.bs-who'); if (u) { w.src = u; w.hidden = false; } }); } catch (e) { /* 絵が無くても頁は使える */ }
    }
    var kinds = Object.keys(BAG_ART).filter(function (id) { return SR.bag.n(id) > 0; }), rows = kinds.length > 2 ? [kinds.slice(0, 2), kinds.slice(2)] : [kinds], h = '';
    rows.forEach(function (ks, r) {
      var all = []; ks.forEach(function (id) { for (var k = 0; k < Math.min(5, SR.bag.n(id)); k++) all.push(id); });
      var gap = Math.min(16, 80 / Math.max(1, all.length - 1)), x0 = 50 - gap * (all.length - 1) / 2;
      all.forEach(function (id, k) { h += '<img src="../assets/items/' + BAG_ART[id] + '.webp" alt="" style="left:' + (x0 + gap * k).toFixed(1) + '%;bottom:' + (rows.length > 1 ? (r ? 4 : 46) : 24) + '%">'; });
    });
    sc.querySelector('.bs-set').innerHTML = h;
  }
  /* 品や素材が多くて下にすきまが無い時は、場面を出さない（札に重ねない） */
  function fitScene() {
    var bd = document.querySelector('#pg-items .mbody'), box = $('itemBox'), sc = document.getElementById('shopScene') || document.getElementById('bagScene'); if (!bd || !box || !sc) return;
    sc.classList.toggle('tight', box.offsetTop + box.offsetHeight + sc.offsetHeight + 24 > bd.clientHeight);
  }
  if (FIELD && window.ResizeObserver && $('itemBox')) { var fitRO = new ResizeObserver(fitScene); fitRO.observe($('itemBox')); fitRO.observe($('itemBox').parentNode); }
  function drawItems() {
    var box = $('itemBox'); if (!box || !SR.bag) return; drawShopScene(); drawBagScene();
    var bg = SR.bag, gold = SR.growth.gold(), sell = !FIELD || !!shopOpen;
    var hd = document.querySelector('#pg-items .mhead h2'); if (hd) { hd.textContent = FIELD && shopOpen ? shopOpen.name : '持ち物'; var old = hd.parentNode.querySelector('img.itsign'); if (old) old.remove(); if (FIELD && shopOpen && shopOpen.sign) { var sg = document.createElement('img'); sg.className = 'itsign'; sg.alt = ''; sg.src = '../' + shopOpen.sign; hd.parentNode.insertBefore(sg, hd); } } /* 店の看板（見出しの左に小さく。見出しの外に置く：中に入れると店の名前が切れた。描き直すたびに古い看板を消す） */
    var bk = document.querySelector('#pg-items .mback'); if (bk) bk.hidden = !!(FIELD && shopOpen); /* 店では「戻る」（メニューへ）を出さない。閉じると店を出る */
    /* 足りないとき：店の人に不足の言葉があれば押せる見た目のまま（うすく）押すとひとこと、無ければ押せない（2026-11-30） */
    var offLine = function (k) { return !!(FIELD && shopOpen); }; /* 町の店では、買えない品の「買う」にもカーソルを乗せる。前は店の人の言葉がある店だけで、ほかの店ではカーソルがどこにも出なかった（779-796） */
    var offCls = function (k) { return offLine(k) ? ' off' : ''; }, offAttr = function (k) { return (offLine(k) ? ' data-off="' + k + '" aria-disabled="true"' : ' disabled') + ' data-help="' + (k === 'noMats' ? '材料が足りないよ。素材は、戦いに勝つと拾えるよ。' : 'お金が足りないよ。戦いに勝つと、お金がもらえるよ。') + '"'; }; /* ライオンの案内：押せない理由（2026-11-30） */
    var matsOkAny = function (id) { var r = SR.ITEMS[id].recipe; return Object.keys(r).every(function (m) { return bg.m(m) >= r[m]; }); };
    var matsOk = function (id) { var r = SR.ITEMS[id].recipe; return Object.keys(r).every(function (m) { return bg.m(m) >= r[m]; }); };
    var canBuy = function (id) { return !shopOpen || !shopOpen.buy || shopOpen.buy.indexOf(id) >= 0; }, canMake = function (id) { return FIELD ? !shopOpen && matsOkAny(id) : !shopOpen || !shopOpen.craft || shopOpen.craft.indexOf(id) >= 0; }; /* 2026-12-06 サニー「アイテム屋さん作るのはしません 作るのは自分で」：フィールドでは店は買うだけ、作るのは持ち物ページで（素材がそろった物） */
    var anyMake = FIELD ? false : !shopOpen || !shopOpen.craft || shopOpen.craft.length > 0;
    /* 持ち物のページ（店でないとき）：買う・作るは店で、と地図への道（2026-11-30 自動改善：店でだけにしたので、どこで買えるかを） */
    var shopHint = '';
    if (FIELD && !shopOpen) { var TMs = null; try { TMs = parent.SR_TOWN_MAP ? parent.SR_TOWN_MAP() : null; } catch (e) { TMs = null; } if (TMs && TMs.shops && Object.keys(TMs.shops).length) shopHint = '<div class="small itshop">買うのは町の店で。素材がそろえば、ここで自分で作れる。<button type="button" class="btn mini itmap" data-nav data-help="店のある所を、地図で見るよ。">地図で見る</button></div>'; }
    var h = shopHint + '<div class="itmoney"><b>お金</b>' + SR.moneyHTML(gold) + (FIELD && shopOpen && shopOpen.say ? '<span class="small itsay' + (SHOP_SCENE[shopOpen.id] ? ' hasscene' : '') + '"><b>' + shopOpen.who + '</b>「' + shopOpen.say + '」</span>' : '') + '<span class="small itrule">戦いには1種類' + SR.ITEM_CARRY + '個まで持っていける。使うと、その人の番はそれで終わる。</span></div><div class="itlist">'; /* 店の人のひとことは、お金の横の説明と入れかえる（2026-12-09 自動改善：フィールドの店は買うだけになったので「買う：お金で。」の行をやめた。行が増えないので、押した札の場所も動かない） */
    /* 持っている物を先に、持っていない物はうすく（2026-11-30 自動改善：0個の札が同じ強さで並び、手持ちが目立たなかった） */
    /* フィールドの持ち物ページでは、買う・作るを出さない（2026-11-30 サニー「店でだけにする」）。持っている物だけを並べる。
       買う・作るは、戦闘の試し（battle/ を単独で開いたとき）だけに残す。フィールドの店はまだ無い */
    /* 持ち物の絵（美術・演出室 ART-INVENTORY-ICONS-20261203、内部試作として採用・status internal_provisional。形で見分ける：葉の束・縦長のしずく瓶・低い四角の陶器・横広の丸瓶） */
    /* 素材の絵（美術・演出室 ART-MATERIAL-ICONS-20261203、内部試作として採用・status internal_provisional） */
    var MAT_ART = { '野草': '../assets/items/material_wild_grass.webp', '澄んだ水': '../assets/items/material_clear_water.webp', '光る苔': '../assets/items/material_glowing_moss.webp', '白い塩': '../assets/items/material_white_salt.webp', '苦い根': '../assets/items/material_bitter_root.webp' };
    var ITEM_ART = { '薬草': '../assets/items/item_herb.webp', '霊水': '../assets/items/item_spirit_water.webp', '清め薬': '../assets/items/item_cleanse.webp', '気付け薬': '../assets/items/item_revive.webp' };
    var ids = Object.keys(SR.ITEMS).sort(function (a, b) { return (bg.n(b) > 0) - (bg.n(a) > 0); });
    if (!sell) ids = ids.filter(function (id) { return bg.n(id) > 0 || canMake(id); }); /* 素材がそろって作れる物も出す */
    else if (shopOpen) ids = ids.filter(function (id) { return canBuy(id) || canMake(id); }); /* その店で扱う品だけ */
    if (!sell && !ids.length) h += '<div class="small itnone">まだ何も持っていない。</div>';
    ids.forEach(function (id) {
      var I = SR.ITEMS[id], rc = Object.keys(I.recipe).map(function (m) { return '<span class="' + (bg.m(m) >= I.recipe[m] ? 'ok' : 'no') + '">' + (MAT_ART[m] ? '<img class="rcimg" src="' + MAT_ART[m] + '" alt="">' : '') + m + '×' + I.recipe[m] + '</span>'; }).join(''); /* 材料の札にも素材の絵（2026-12-03） */
      h += '<div class="itcard' + (bg.n(id) > 0 ? '' : ' none') + (sell ? ' insell' : '') + (ITEM_ART[id] ? ' hasimg' : '') + '">' + (ITEM_ART[id] ? '<img class="itimg" src="' + ITEM_ART[id] + '" alt="">' : '') + '<div class="ith"><b>' + id + '</b><span class="itn' + (popItem === id ? ' itglow' : '') + '">持っている ' + bg.n(id) + '</span></div><div class="small">' + I.fx + '</div>' + (FIELD && !sell && bg.n(id) > 0 && SR.FLAVOR[id] ? '<div class="itflav">' + SR.FLAVOR[id] + '</div>' : '') +
        (!sell && !canMake(id) ? '' : '<div class="itact">' + (sell && canBuy(id) ? '<button class="btn mini' + (gold >= I.price ? '' : offCls('noMoney')) + '" data-nav data-itbuy="' + id + '"' + (gold >= I.price ? ' data-help="お金で買うよ。持っている数が1つ増えるよ。"' : offAttr('noMoney')) + '>買う ' + SR.moneyText(I.price) + '</button>' + (gold >= I.price || canMake(id) ? '' : '<small class="itwhy">お金が足りない</small>') : '') + /* 押せない理由を札の横に。作るもある札は、横が混むので出さない（2026-12-04 自動改善） */
        (canMake(id) ? '<button class="btn mini primary' + (bg.canCraft(id) ? '' : offCls(matsOk(id) ? 'noMoney' : 'noMats')) + '" data-nav data-itcraft="' + id + '"' + (bg.canCraft(id) ? (FIELD ? ' data-help="素材を使って、自分で作るよ。"' : ' data-help="素材とお代で作るよ。買うより安いよ。"') : offAttr(matsOk(id) ? 'noMoney' : 'noMats')) + '>作る' + (I.fee ? '（' + SR.moneyText(I.fee) + '）' : '') + '</button><span class="itrc">' + rc + '</span>' : '') + '</div>') + '</div>';
    });
    if (FIELD && !sell && ids.length) for (var es = ids.length; es < Object.keys(SR.ITEMS).length; es++) h += '<div class="itcard itslot" aria-hidden="true"></div>'; /* まだ持っていない種類の数だけ、点線のあき枠（まだ入る・まだ見つかる、を字でなく形で。2026-12-04 自動改善） */
    /* 素材：1つも持っていないあいだは、一覧を出さない（序盤は情報を少なく。2026-11-30 自動改善）。持っている素材を先に */
    var mats = Object.keys(SR.MATERIALS), haveM = mats.filter(function (m) { return bg.m(m) > 0; });
    if (FIELD && !haveM.length && (!shopOpen || !anyMake)) { box.innerHTML = h + '</div>'; return; }
    mats.sort(function (a, b) { return (bg.m(b) > 0) - (bg.m(a) > 0); });
    h += '</div><div class="grp">素材（戦いに勝つと拾える）</div><div class="itmats">' + mats.map(function (m) {
      return '<div class="itmat' + (bg.m(m) > 0 ? '' : ' none') + (MAT_ART[m] ? ' hasimg' : '') + '" title="' + SR.MATERIALS[m] + '">' + (MAT_ART[m] ? '<img class="matimg" src="' + MAT_ART[m] + '" alt="">' : '') + '<b>' + m + '</b><span>' + bg.m(m) + '</span>' + (FIELD && !sell && bg.m(m) > 0 && SR.FLAVOR[m] ? '<small class="itflav">' + SR.FLAVOR[m] + '</small>' : '') + '</div>';
    }).join('') + '</div>';
    box.innerHTML = h; popItem = null; /* 光らせるのは一度だけ */
  }
  $('title').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-itbuy],[data-itcraft]'); if (!b || !SR.bag) return;
    if (b.hasAttribute('data-off')) { if (shopOpen) shopOpen.say = (shopOpen.lines || {})[b.getAttribute('data-off')] || ''; SR.sound.se('back'); var keep0 = nav.idx; drawItems(); nav.idx = keep0; nav.refresh(); return; } /* 足りないときは、店の人のひとこと（2026-11-30 シナリオ室の不足の言葉） */
    var isBuy = b.hasAttribute('data-itbuy'), ok = isBuy ? SR.bag.buy(b.getAttribute('data-itbuy')) : SR.bag.craft(b.getAttribute('data-itcraft'));
    if (ok && shopOpen) shopOpen.say = (shopOpen.lines || {})[isBuy ? 'bought' : 'crafted'] || '';
    popItem = ok ? b.getAttribute(isBuy ? 'data-itbuy' : 'data-itcraft') : null; /* 増えた品の「持っている」を一度だけ光らせる（2026-11-30） */ /* 買えた・作れたら、店の人のひとこと（会話で止めない） */
    SR.sound.se(ok ? 'ok' : 'back'); var keep = nav.idx; drawItems(); nav.idx = keep; nav.refresh();
  });
  /* 町の地図（2026-11-30 サニー「地図を作成したい」→ 遊ぶ人が見る町の地図）：フィールド（親）が出入口のつながりから並べた区画を、紙の上の絵にする（parent.SR_TOWN_MAP）。
     いまいる区画に金のふちと「いまここ」、始められる出来事のある区画に羽根ペン（金＝メイン、白＝サブ）。区画の並びは仮の地図のつながりを写しただけ */
  var mapOpen = null; /* 地図を開いたとき、すぐ大きくする区画（手記の「地図で見る」） */
  var mapRegion = null; /* 地図のページで見ている地方（null＝いまいる地方）。メニューを開き直すと、いまいる地方に戻る */
  function drawTownMap() {
    var box = document.getElementById('mapBox'); if (!box) return;
    var T = null; try { T = (parent && parent.SR_TOWN_MAP) ? parent.SR_TOWN_MAP(mapRegion || undefined) : null; } catch (e) { T = null; }
    /* 地方ごとの地図（2026-11-30 サニー「他の場所もお願い」）。見出しは「地図」のまま（地方の名前を入れると、せまい画面で「閉じる」に重なった）。地方の名前は、下の切りかえの札に出す */
    if (!T || !T.cells || !T.cells.length) { box.innerHTML = '<p>地図は、まだ描かれていない。</p>'; return; }
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    /* 枠の大きさ（2026-11-30 サニー「本のページの縦横比と同じサイズの枠にして」）：どの区画も、本の見開きと同じ縦横比（1.6：1）の同じ大きさの枠。絵の下に名前の帯（LB）を足す */
    var S = 4, LB = 26 /* 名前の帯 22→26（名前の字を大きくしたので。2026-12-05 自動改善） */, GX = 28, GY = 16, PAD = 132, xs = T.cells.map(function (c) { return c.x; }), ys = T.cells.map(function (c) { return c.y; });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys), x1 = Math.max.apply(null, xs), y1 = Math.max.apply(null, ys);
    var sizeOf = function () { return { w: 44 * S, h: 44 * S / 1.6 + LB }; }; /* どの区画も同じ枠：本の見開きの縦横比（1.6：1）。絵は見開き全体（紙の余白ごと） */
    var colW = {}, rowH = {}; T.cells.forEach(function (c) { var z = sizeOf(c); colW[c.x] = Math.max(colW[c.x] || 0, z.w); rowH[c.y] = Math.max(rowH[c.y] || 0, z.h); });
    var colX = {}, rowY = {}, cx = PAD, cy = 18, i;
    for (i = x0; i <= x1; i++) { colX[i] = cx; cx += (colW[i] || 44 * S) + GX; }
    for (i = y0; i <= y1; i++) { rowY[i] = cy; cy += (rowH[i] || 16 * S + LB) + GY; }
    var W = cx - GX + PAD, H = cy - GY + ((T.gates || []).some(function (g) { return g.side === 'S'; }) ? 46 : 16); /* 南の門の字（「草原へ」）は、札の下に場所をとる。札の名前と重なって読めなかった（2026-12-09） */
    var at = {}; T.cells.forEach(function (c) { var z = sizeOf(c); at[c.id] = { x: colX[c.x] + (colW[c.x] - z.w) / 2, y: rowY[c.y] + (rowH[c.y] - z.h) / 2, w: z.w, h: z.h, c: c }; });
    var mid = function (p) { return [p.x + p.w / 2, p.y + (p.h - LB) / 2]; };
    var QS = 34 /* 羽根ペン 26→34（スマホ横で地図は約0.5倍になり、画面で 12px だった。2026-12-05 自動改善） */, quill = function (x, y, gold, n) { return '<image href="../assets/ui/menu/quest_quill_' + (gold ? 'main' : 'sub') + '.webp" x="' + (x - 2) + '" y="' + (y - 2) + '" width="' + QS + '" height="' + QS + '"/>' + (n > 1 ? '<text x="' + (x + QS - 3) + '" y="' + (y + QS - 6) + '" font-size="15" fill="#5a3e1e" font-weight="700">' + n + '</text>' : ''); };
    var roads = T.links.map(function (l) { var a = at[l[0]], b = at[l[1]]; if (!a || !b) return ''; var A = mid(a), B = mid(b); return '<line x1="' + A[0] + '" y1="' + A[1] + '" x2="' + B[0] + '" y2="' + B[1] + '" stroke="#b89a6a" stroke-width="9" stroke-linecap="round"/><line x1="' + A[0] + '" y1="' + A[1] + '" x2="' + B[0] + '" y2="' + B[1] + '" stroke="#e8d8b4" stroke-width="5" stroke-linecap="round"/>'; }).join('');
    /* となりの地域への門（2026-12-05 自動改善）：スマホ横で地図は約0.55倍になり、字が高さ 9px・押せる所も 9px だった。字を 15→22 にし、字のまわりに見えない四角（押せる所）を置く */
    var GF = 22, gateHit = function (g, x, y, d) { if (!g.region) return ''; var n = (g.regionName || g.title || '').length + 3, w = n * GF + 24, h = GF + 56, x0 = d[0] < 0 ? x - w + 12 : d[0] > 0 ? x - 12 : x - w / 2;
      return '<rect class="tm-gate-hit" x="' + x0 + '" y="' + (y - GF / 2 - h / 2 + 2) + '" width="' + w + '" height="' + h + '" fill="transparent" data-greg="' + g.region + '" aria-hidden="true"/>'; };
    /* 行けない門の行き先（東門の外・王都 など）：12 では地図ごと縮むスマホ横で 7px と読めなかった。20 にし、「・」で2行に分けて地図の外にはみ出さない（2026-12-05 自動改善） */
    var gateLines = function (t, x) { var a = String(t || '').split('・'); if (a.length < 2) return esc(t) + 'へ'; return '<tspan x="' + x + '" dy="-0.55em">' + esc(a[0]) + '</tspan><tspan x="' + x + '" dy="1.15em">' + esc(a.slice(1).join('・')) + 'へ</tspan>'; };
    var gates = (T.gates || []).map(function (g) { var a = at[g.from]; if (!a) return ''; var d = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] }[g.side], M = mid(a), ex = M[0] + d[0] * (a.w / 2 + 26), ey = M[1] + (d[1] > 0 ? (a.h + LB) / 2 + 14 : d[1] * (a.h / 2 + 16));
      return '<line x1="' + M[0] + '" y1="' + M[1] + '" x2="' + ex + '" y2="' + ey + '" stroke="#b89a6a" stroke-width="5" stroke-dasharray="3 6" stroke-linecap="round"/>' + gateHit(g, ex + d[0] * 4, ey + (d[1] > 0 ? 20 : d[1] ? d[1] * 12 : -8), d) + '<text x="' + (ex + d[0] * 4) + '" y="' + (ey + (d[1] > 0 ? 20 : d[1] ? d[1] * 12 : -8)) + '" font-size="' + (g.region ? GF : 20) + '" fill="' + (g.region ? '#8a4e10' : '#7a5a36') + '"' + (g.region ? ' font-weight="700" text-decoration="underline" class="tm-gate" data-nav tabindex="0" role="button" data-greg="' + g.region + '" data-help="' + esc(g.regionName || '') + 'の地図を見るよ。"' : '') + ' text-anchor="' + (d[0] < 0 ? 'end' : d[0] > 0 ? 'start' : 'middle') + '">' + (g.region && g.side === 'W' ? '◂ ' : '') + (g.region ? esc(g.regionName || g.title) + 'へ' : gateLines(g.title, ex + d[0] * 4)) + (g.region ? { E: ' ▸', N: ' ▴', S: ' ▾' }[g.side] || '' : '') /* 矢印は門の向きに（西の門なら左向き。2026-11-30 自動改善：左の門に右向きの矢印が出ていた） */ /* 地方へつながる門は、地方の名前だけ（長いと地図のはしで切れる） */ + '</text>'; }).join(''); /* 行ったことのある地方への門は、押すとその地方の地図へ */
    var cells = T.cells.map(function (c) { var p = at[c.id], CW = p.w, CH = p.h, here = T.here === c.id, m = (T.marks || {})[c.id] || { main: 0, sub: 0 }, out = !/^norn-/.test(c.id) || /kingsroad/.test(c.id);
      var qx = p.x + CW - QS, icons = '';
      if (m.main) { icons += quill(qx - (m.main > 1 ? 10 : 0), p.y + 4, true, m.main); qx -= (m.main > 1 ? QS + 18 : QS + 4); }
      if (m.sub) icons += quill(qx - (m.sub > 1 ? 10 : 0), p.y + 4, false, m.sub);
      /* 全体図でも、メインの羽根ペンの左に相手の顔の丸（地図の升を開かなくても、誰に会うか分かる。2026-12-04 自動改善） */
      var fSeen = {}, cFaces = ((T.pins || {})[c.id] || []).filter(function (pn) { if (!pn.main || !pn.face || fSeen[pn.face.src]) return false; fSeen[pn.face.src] = 1; return true; }).slice(0, 3).map(function (pn) { return pn.face; });
      if (cFaces.length) { var fR = m.sub ? qx - (m.sub > 1 ? 10 : 0) - 4 : qx + QS; cFaces.forEach(function (fc, i) { var cx = fR - 11 - (cFaces.length - 1 - i) * 16, cy = p.y + 19 /* 羽根ペン（34）のまん中にそろえる */, fid = 'tmf-' + c.id + '-' + i; icons += '<g class="tm-face"><clipPath id="' + fid + '"><circle cx="' + cx + '" cy="' + cy + '" r="11"/></clipPath><circle cx="' + cx + '" cy="' + cy + '" r="11" fill="#efe3c8"/><image href="../' + esc(fc.src) + '" x="' + (cx - 11 + fc.pos[0]) + '" y="' + (cy - 11 + fc.pos[1]) + '" width="' + fc.size[0] + '" height="' + fc.size[1] + '" preserveAspectRatio="none" clip-path="url(#' + fid + ')"/><circle cx="' + cx + '" cy="' + cy + '" r="11" fill="none" stroke="#c9a34a" stroke-width="1.5"/></g>'; }); }
      /* 店のある区画に、左上の小さな「店」の札（2026-11-30 自動改善：大きい絵を開かなくても、店のある所が分かる） */
      var nShop = ((T.shops || {})[c.id] || []).length;
      if (nShop) icons += '<g class="tm-shopmark"><rect x="' + (p.x + 5) + '" y="' + (p.y + 5) + '" width="' + (nShop > 1 ? 46 : 30) + '" height="28" rx="5" fill="#7a4a22" stroke="#e8c27a" stroke-width="1.5"/><text x="' + (p.x + 20) + '" y="' + (p.y + 25.5) + '" font-size="19" font-weight="700" text-anchor="middle" fill="#fff6e0">店</text>' /* 札 22×20→30×28、字 13→19（スマホ横で字が 6px だった。2026-12-05 自動改善） */ + (nShop > 1 ? '<text x="' + (p.x + 41) + '" y="' + (p.y + 25.5) + '" font-size="15" font-weight="700" text-anchor="middle" fill="#fff6e0">' + nShop + '</text>' : '') + '</g>';
      /* 区画の絵（2026-11-30 サニーの案）：その場所のページを、建物をたたんで真上から撮ったもの（町の人は入れない）。絵が無い区画は紙の色の四角のまま */
      var tile = (T.tiles || {})[c.id], pic = '';
      if (tile) pic = '<clipPath id="tmc-' + c.id + '"><rect x="' + p.x + '" y="' + p.y + '" width="' + CW + '" height="' + CH + '" rx="9"/></clipPath>' +
        '<g clip-path="url(#tmc-' + c.id + ')"><image href="../' + tile.image + '" x="' + p.x + '" y="' + p.y + '" width="' + CW + '" height="' + (CH - LB) + '" preserveAspectRatio="xMidYMid slice"/>' +
        '<rect x="' + p.x + '" y="' + (p.y + CH - LB) + '" width="' + CW + '" height="' + LB + '" fill="' + (here ? '#fbe9b0' : '#fbf3de') + '"/></g>';
      /* 赤い点：区画の中の割合（u,v）を、見開きの絵の上の位置に直す（区画は絵のまん中） */
      var su = 0.5, sv = 0.5; if (here && T.spot) { su = tile && tile.vw ? 0.5 + (T.spot.u - 0.5) * tile.mw / tile.vw : T.spot.u; sv = tile && tile.vh ? 0.5 + (T.spot.v - 0.5) * tile.mh / tile.vh : T.spot.v; }
      var ty = tile ? p.y + CH - 6 : p.y + CH / 2 + (here ? 2 : 6), narrow = CW < 150, nm = String(c.title), rp = T.regionName ? String(T.regionName) + '・' : ''; if (rp && nm.indexOf(rp) === 0 && nm.length > rp.length) nm = nm.slice(rp.length); /* 地方の地図の中では、地方の名前（「王道・」）を外して短く（スマホで長い名前が 7px だった。拡大の帯は全部の名前。2026-12-09 自動改善） */
      return '<g class="tm-cell' + (here ? ' here' : '') + (T.visited && !T.visited[c.id] && !here ? ' yet' : '') + '" data-id="' + c.id + '"' + (tile ? ' data-nav tabindex="0" role="button" aria-label="' + esc(c.title) + 'を大きく見る"' : '') + '><rect x="' + p.x + '" y="' + p.y + '" width="' + CW + '" height="' + CH + '" rx="9" fill="' + (out ? '#e6dcc0' : '#fbf3de') + '"/>' + pic +
        '<rect class="tm-frame" x="' + p.x + '" y="' + p.y + '" width="' + CW + '" height="' + CH + '" rx="9" fill="none" stroke="' + (here ? '#d9a441' : '#8a6a3e') + '" stroke-width="' + (here ? 4 : 1.5) + '"/>' +
        '<text x="' + (p.x + CW / 2) + '" y="' + ty + '" font-size="' + (narrow ? 11 : Math.min(tile ? 19 : 17, Math.floor((CW - 20) / Math.max(1, nm.length)))) /* 地図の区画の名前 13→15→19（スマホ横では地図ごと約0.5倍に縮み、15 でも画面で 7px だった。2026-12-05 自動改善。「いまここ」は絵の右下の札に移したので、名前はどの区画もまん中） */ + '" font-weight="700" text-anchor="middle" fill="#3a2a1c" font-family="\'Shippori Mincho B1\',serif">' + esc(nm) + '</text>' +
        (here ? (tile ? '<g class="tm-here"><rect x="' + (p.x + CW - 84) + '" y="' + (p.y + CH - LB - 30) + '" width="78" height="25" rx="5" fill="#fbe9b0" stroke="#b8322a" stroke-width="1.5"/><text x="' + (p.x + CW - 45) + '" y="' + (p.y + CH - LB - 11.5) + '" font-size="17" font-weight="700" text-anchor="middle" fill="#b8322a">いまここ</text></g>' /* 絵の右下の札（名前の帯にあると、7文字の名前と重なる。2026-12-05 自動改善） */ : '<text x="' + (p.x + CW / 2) + '" y="' + (p.y + CH / 2 + 22) + '" font-size="13" font-weight="700" text-anchor="middle" fill="#b8322a">いまここ</text>') /* 11.5→13（画面で 8px と小さかった。7文字の名前とも重ならない。2026-12-03） */ : '') +
        (here && T.spot ? '<g class="tm-spot"><circle cx="' + (p.x + su * CW) + '" cy="' + (p.y + sv * (CH - LB)) + '" r="9" fill="rgba(184,50,42,.28)"/><circle cx="' + (p.x + su * CW) + '" cy="' + (p.y + sv * (CH - LB)) + '" r="4.5" fill="#d8362c" stroke="#fff8ef" stroke-width="1.6"/></g>' : '') +   /* いま立っている所の赤い点（2026-11-30） */
        ((m.main || m.sub) && tile /* 羽根ペンがある時だけ下じき（店の札だけの区画に、空の白い丸が出ていた。2026-12-05 自動改善） */ ? '<rect x="' + (qx - (m.sub > 1 ? 14 : 4)) + '" y="' + (p.y + 3) + '" width="' + (p.x + CW - 3 - (qx - (m.sub > 1 ? 14 : 4))) + '" height="26" rx="13" fill="rgba(251,243,222,.88)"/>' : '') + icons + '</g>'; }).join('');
    /* 地方の切りかえ（行ったことのある地方が2つ以上あるときだけ出す） */
    var regBar = (T.regions || []).length > 1 ? '<div class="tm-regs">' + T.regions.map(function (r) { return '<button type="button" class="btn mini' + (r.id === T.region ? ' sel' : '') + '" data-nav data-treg="' + r.id + '" data-help="' + esc(r.name) + 'の地図を見るよ。">' + esc(r.name) + '</button>'; }).join('') + '</div>' : '';
    /* スマホ横で5段ある地図（エルデ森林・王道）は、高さに合わせると約0.3倍に縮み、名前が 6px だった。0.55倍で出して縦にすべらせ、いまいる段をまん中に（2026-12-09 自動改善） */
    var tmTall = y1 - y0 + 1 >= 5 && document.body.classList.contains('field-page') && window.matchMedia && matchMedia('(orientation:landscape) and (max-height:400px)').matches;
    var tmSvg = '<svg class="tm"' + (tmTall ? ' style="width:' + Math.round(W * 0.55) + 'px"' : '') + ' viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ノルンの町の地図">' + roads + gates + cells + '</svg>';
    box.innerHTML = regBar + (tmTall ? '<div class="tm-sc">' + tmSvg + '</div>' : tmSvg) +
      '<p class="tm-note">' + (T.inTown ? '' : T.hereName ? 'いまは、' + (T.hereRegionName ? esc(T.hereRegionName) + 'の' : '') + esc(T.hereName) + (T.insideName ? '（' + esc(T.insideName) + (/の中$/.test(T.insideName) ? '' : 'の中') + '）' : '') + 'にいる。<br>' : 'いまは、ほかの場所にいる。<br>') /* いまいる所の文は1行目、記号の説明は2行目に（折り返しで「る。」だけ残るのを避ける。2026-12-03） */ /* 「ほかの場所」だけでは、どこか分からなかった（2026-12-03） */ + '<img class="tm-ico" src="../assets/ui/menu/quest_quill_main.webp" alt="金の羽根ペン">＝メイン、<img class="tm-ico" src="../assets/ui/menu/quest_quill_sub.webp" alt="白い羽根ペン">＝サブ。<span class="tm-shopico">店</span>＝買い物ができる所。' /* 説明の言葉を、地図の上と同じしるしの絵に（言葉で探さなくても見比べられる。2026-12-04） */ + '絵を押すと大きく見えて、行った所へはそこから行ける。</p>';
    /* 区画を押すと大きく見える（2026-11-30 自動改善）：その区画の見開きの絵を、地図の上に大きく出す。もう一度押すか、閉じるで戻る（上の「閉じる」と字をそろえた。2026-12-05 自動改善） */
    var big = function (id) {
      var c = T.cells.filter(function (k) { return k.id === id; })[0], tile = (T.tiles || {})[id]; if (!c || !tile) return;
      var here = T.here === id, m = (T.marks || {})[id] || { main: 0, sub: 0 }, dot = '';
      if (here && T.spot) { var u = tile.vw ? 0.5 + (T.spot.u - 0.5) * tile.mw / tile.vw : T.spot.u, v = tile.vh ? 0.5 + (T.spot.v - 0.5) * tile.mh / tile.vh : T.spot.v; dot = '<i class="tm-bdot" style="left:' + (u * 100) + '%;top:' + (v * 100) + '%"></i>'; }
      /* 羽根ペンの場所を、絵の上に（金＝メイン、白＝サブ。同じ入口に重なるときは、少しずつずらす） */
      var seenAt = {}, pinH = ((T.pins || {})[id] || []).map(function (pn) { var pu = tile.vw ? 0.5 + (pn.u - 0.5) * tile.mw / tile.vw : pn.u, pv = tile.vh ? 0.5 + (pn.v - 0.5) * tile.mh / tile.vh : pn.v, key = Math.round(pu * 60) + ',' + Math.round(pv * 40), k = seenAt[key] = (seenAt[key] || 0) + 1;
        return '<img class="tm-bpin" src="../assets/ui/menu/quest_quill_' + (pn.main ? 'main' : 'sub') + '.webp" alt="" style="left:' + (pu * 100) + '%;top:' + (pv * 100) + '%;margin-left:' + ((k - 1) * 9 - 11) + 'px">' + (pn.face ? '<i class="tm-bface" aria-hidden="true" style="left:' + (pu * 100) + '%;top:' + (pv * 100) + '%;background-image:url(&quot;../' + String(pn.face.src).replace(/["<>&]/g, '') + '&quot;);background-size:' + pn.face.size[0] + 'px ' + pn.face.size[1] + 'px;background-position:' + pn.face.pos[0] + 'px ' + pn.face.pos[1] + 'px"></i>' : ''); }).join(''); /* メインの相手の顔を羽根ペンの横に（2026-12-04 自動改善） */
      /* 店のしるし（2026-11-30 自動改善）：店の建物の入口に「店」の札。絵の下の帯にも店の名前 */
      var shopL = (T.shops || {})[id] || [], shopH = shopL.map(function (sp) { var su = tile.vw ? 0.5 + (sp.u - 0.5) * tile.mw / tile.vw : sp.u, sv = tile.vh ? 0.5 + (sp.v - 0.5) * tile.mh / tile.vh : sp.v; return '<i class="tm-bshop" style="left:' + (su * 100) + '%;top:' + (sv * 100) + '%" title="' + esc(sp.name) + '">店</i>'; }).join('');
      pinH += shopH;
      var q = (shopL.length ? '<span class="tm-bshopn" data-help="' + esc(shopL.map(function (sp) { return sp.name; }).join('と')) + 'があるよ。店の人と話すと、買う・作るができるよ。">店：' + esc(shopL.map(function (sp) { return String(sp.name).replace(/^[^の]+の/, ''); }).join('・')) + '</span>' : '') + /* 店の名前は短く一つに（2軒だと帯があふれた。2026-11-30） */ (m.main ? '<span><img src="../assets/ui/menu/quest_quill_main.webp" alt="">メイン ' + m.main + '</span>' : '') + (m.sub ? '<span><img src="../assets/ui/menu/quest_quill_sub.webp" alt="">サブ ' + m.sub + '</span>' : '');
      var d = document.createElement('div'); d.className = 'tm-big' + (!here && T.visited && !T.visited[id] ? ' yet' : ''); /* まだ行っていない区画は、大きい絵もうすく（一覧と同じ見え方） */ d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', c.title);
      d.innerHTML = '<div class="tm-bcard"><div class="tm-bpic"><img src="../' + tile.image + '" alt="">' + pinH + dot + '</div><div class="tm-bbar"><b>' + esc(c.title) + '</b>' + (here ? '<em>いまここ</em>' : '') + q + (here ? '' : !(T.visited || {})[id] ? '<small class="tm-bno" data-help="歩いて一度入ると、ここへすぐ行けるようになるよ。">まだ行っていない</small>' : T.travel ? '<button type="button" class="tm-bgo" data-help="この場所へ、すぐに行くよ。ページをめくって着くよ。">ここへ行く</button>' : '<small class="tm-bno" data-help="いまは物語の途中だから、ここを離れられないよ。">いまは行けない</small>') + '<button type="button" class="tm-bclose" data-help="大きい絵を閉じて、地図にもどるよ。">閉じる</button></div></div>';
      d.addEventListener('click', function () { d.remove(); var g = box.querySelector('.tm-cell[data-id="' + id + '"]'); if (g && g.focus) g.focus(); });
      var go = d.querySelector('.tm-bgo'); if (go) go.addEventListener('click', function (e) { e.stopPropagation(); try { parent.postMessage({ type: 'sr-map-travel', id: id }, location.origin); } catch (er) {} }); /* 地図からワープ（2026-11-30 サニー「地図でワープできるように」） */
      var old = box.querySelector('.tm-big'); if (old) old.remove(); box.appendChild(d); var b = go || d.querySelector('.tm-bclose'); if (b) { b.classList.add('tmf'); b.focus(); }
    };
    Array.prototype.forEach.call(box.querySelectorAll('[data-greg]'), function (b) { var go = function (e) { e.stopPropagation(); mapRegion = b.getAttribute('data-greg'); SR.sound.se('tick'); drawTownMap(); lastMode = null; nav.refresh(); }; b.addEventListener('click', go); b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(e); } }); });
    Array.prototype.forEach.call(box.querySelectorAll('[data-treg]'), function (b) { b.addEventListener('click', function (e) { e.stopPropagation(); mapRegion = b.getAttribute('data-treg'); drawTownMap(); lastMode = null; nav.refresh(); }); });
    var tmSc = box.querySelector('.tm-sc'); if (tmSc) setTimeout(function () { var h = tmSc.querySelector('.tm-cell.here'); if (!h) return; var r = h.getBoundingClientRect(), q = tmSc.getBoundingClientRect(); tmSc.scrollTop += r.top - q.top - (q.height - r.height) / 2; }, 0);
    if (mapOpen) { var mo = mapOpen; mapOpen = null; if (T.cells.some(function (k) { return k.id === mo; })) setTimeout(function () { big(mo); }, 60); } /* 手記の「地図で見る」から来たとき、その区画を大きく */
    Array.prototype.forEach.call(box.querySelectorAll('.tm-cell[tabindex]'), function (g) {
      g.addEventListener('click', function () { big(g.getAttribute('data-id')); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); /* 下の文書ぜんたいのキーにも届くと、開いたとたんに「ここへ行く」まで押していた（絵を閉じたあとの決定で、いきなり飛んだ。779-789） */ document.body.classList.add('keyb'); big(g.getAttribute('data-id')); } });
    });
  }
  // クエストの手記（2026-11-30 サニー）：フィールド（親）の記録から作った一覧を読んで並べるだけ（parent.SR_QUESTS）
  /* 手記の目次（2026-12-05 サニー「目次みたいにしてほしい／本棚のボタンいらない／旅の手記（クエスト）・ミニゲームの手記（仮）・謎解きの手記・戦いの手記（再戦ができる）」）。
     手記を開くと、本のはじめの目次。押すとその章。章の上の「目次へ」で戻る。ミニゲーム・本・再戦はフィールド（親）が開く（sr-journal） */
  var jAt = 'toc', jPick = '';
  /* 戦いの案内の文（ライオン）。戦いの中の案内と、戦いの手記の「遊び方」で同じ文を使う。文の印：[[押す札・技]]＝金の札、{{ゲージ・HP}}＝青、<<ブレイク>>＝赤金。\n で改行。文はシナリオ室の差分 v01（scenario/戦いの案内_文差分_v01） */
  function tutNm(id) { var a = SR.skills[id]; return (a && a.label) || id; }   // 画面の技の名前（解析＝アナライズ など）
  function tutFmt(t) {
    return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; })
      .replace(/\[\[(.+?)\]\]/g, '<b class="tk">$1</b>').replace(/\{\{(.+?)\}\}/g, '<b class="tg">$1</b>').replace(/&lt;&lt;(.+?)&gt;&gt;/g, '<b class="tb">$1</b>').replace(/\n/g, '<br>');
  }
  var TUT_T = { gauge: '{{青いブレイクゲージ}}を0にすると<<ブレイク>>！\nしばらく敵が動けず、大ダメージを狙えるよ。',
    analyze: function () { return 'ヴォルトの導機術 [[' + tutNm('解析') + ']] で、\n敵を<<ブレイク>>しやすくしよう。'; },
    kuzushi: function () { return 'ナハトの刀剣術 [[' + tutNm('崩し斬り') + ']] を使おう。'; },
    magic: 'ヴォルトは魔法も使えるよ。\n[[魔法]] の中を見てみよう。' };
  /* 戦いの手記の「遊び方」（2026-12-06 自動改善。キュー763「手記に遊び方」）：ライオンに一度教わったことを、あとから読み返せる。
     教わる前の項目は出さない（序盤は情報を少なく）。回復の一文は、案内の「HPが減ったね」をその場でなくても読める形にした仮の文（シナリオ室へ依頼） */
  function jHow(t) {
    var H = [];
    if (t && t.first) H.push({ h: 'ブレイク', l: [TUT_T.gauge, TUT_T.analyze(), TUT_T.kuzushi()] });
    if (t && t.boss) H.push({ h: '魔法と回復', l: [TUT_T.magic, '減った{{HP}}は、\nヴォルトの魔法 [[' + tutNm('小回復') + ']] で回復できるよ。'] }); /* 読み返し用の言い方（シナリオ室 2026-12-10 STORY-BATTLE-JOURNAL-REREAD） */
    if (!H.length) return '';
    return '<section class="jhow"><h3><img src="../assets/ui/guide/lion_full.webp?v=3" alt="">戦いのおさらい<small>ライオンに教わったこと</small></h3>' + H.map(function (x) { return '<div class="jh"><b class="jht">' + x.h + '</b>' + x.l.map(function (l) { return '<p>' + tutFmt(l) + '</p>'; }).join('') + '</div>'; }).join('') + '</section>';
  }
  var JCH = [['trip', '旅の手記'], ['mini', 'ミニゲームの手記（仮）'], ['nazo', '謎解きの手記'], ['fight', '戦いの手記'], ['who', '人物帳'], ['beast', '図鑑'], ['scrap', '本のきれはし']];
  function drawQuests(keep) {
    var box = document.getElementById('questBox'); if (!box) return;
    var J = null; try { J = parent && parent.SR_JOURNAL ? parent.SR_JOURNAL() : null; } catch (e) { J = null; }
    if (J && J.at) { jAt = J.at; jPick = J.pick || ''; } else if (!keep) jAt = 'toc';
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var h2 = document.querySelector('#pg-quest .mhead h2'); if (h2) h2.textContent = jAt === 'toc' ? '手記' : (JCH.filter(function (c) { return c[0] === jAt; })[0] || ['', '手記'])[1].replace('（仮）', ''); /* 題は短く。長いと「閉じる」の下にかくれた（779-790） */
    var minis = (J && J.minis) || [], books = (J && J.books) || [], fights = (J && J.fights) || [], who = (J && J.people) || [], beasts = (J && J.beasts) || [], scraps = (J && J.scraps) || [];
    var has = { who: who.length, beast: beasts.length, scrap: scraps.length }, chs = JCH.filter(function (c) { return has[c[0]] !== 0; });   /* 人物帳・図鑑・きれはしは、1つでも載ってから目次に出す（2026-12-31 改善案B7・B9） */
    var trip = []; try { trip = (parent && parent.SR_QUESTS) ? parent.SR_QUESTS() : []; } catch (e) { trip = []; }
    var mainQ = trip.filter(function (q) { return q.kind === 'main'; })[0];
    var mb = document.querySelector('#pg-quest .mback'); if (mb) mb.textContent = jAt === 'toc' ? '戻る' : '目次へ';
    if (jAt === 'toc') {
      var sub = { trip: mainQ ? '目当て：' + mainQ.goal : 'まだ何も書かれていない',
        mini: minis.length ? minis.length + 'つ' : 'まだない',
        nazo: books.length ? books.filter(function (b) { return b.state === 'done' && !b.again; }).length + '／' + books.filter(function (b) { return !b.again; }).length + ' 冊 解けた' : 'まだない',
        fight: fights.length ? fights.length + '種の戦い・再戦できる' : 'まだない', who: who.length + '人', beast: beasts.length + '種', scrap: scraps.length + '枚' };
      /* 章ごとの絵（2026-12-05 サニー「ぱっと見、どれが何の手記かわからないから見た目でわかるように」）：美術室の章の扉絵（pixel/元絵/手記_章の扉絵_v01。旅＝羽根ペンと地図、ミニゲーム＝屋台、謎解き＝本と虫めがね、戦い＝刀と杖） */
      var JIC = { trip: '../assets/ui/journal/journey.webp', mini: '../assets/ui/journal/minigames.webp', nazo: '../assets/ui/journal/mystery.webp', fight: '../assets/ui/journal/battle.webp', who: 'img/nacht_face.jpg', beast: '../assets/ui/book/sr-beast.webp', scrap: '../assets/ui/paper/folded.webp' };
      box.innerHTML = '<ol class="jtoc">' + chs.map(function (c, i) { return '<li class="j-' + c[0] + '"><button type="button" data-nav data-jt="' + c[0] + '"><span class="jic" aria-hidden="true"><img src="' + JIC[c[0]] + '" alt=""></span><i class="jno">' + '一二三四五六七'.charAt(i) + '</i><b>' + esc(c[1]) + '</b><span class="jdots" aria-hidden="true"></span><small>' + esc(sub[c[0]]) + '</small></button></li>'; }).join('') + '</ol>';
      return;
    }
    if (jAt === 'trip') { var inner = document.createElement('div'); drawTrip(inner); box.innerHTML = inner.innerHTML; return; }
    var card = function (o) { return '<li><button type="button" class="jcard" data-nav data-jk="' + o.kind + '" data-jid="' + esc(o.id) + '">' + (o.thumb ? '<img class="jth' + (o.pix ? ' pix' : '') + '" src="' + esc(o.thumb) + '" alt="">' : '') + '<span><b>' + esc(o.title) + '</b><small>' + o.sub + '</small></span>' + (o.act ? '<em>' + esc(o.act) + '</em>' : '') + '</button></li>'; };
    if (jAt === 'who' || jAt === 'beast' || jAt === 'scrap') {
      var bgOf = function (f) { return 'background-image:url(&quot;../' + esc(f.src) + '&quot;);background-size:' + f.size[0] + 'px ' + f.size[1] + 'px;background-position:' + f.pos[0] + 'px ' + f.pos[1] + 'px'; };
      var ps = function (a) { return a.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join(''); };
      if (jAt === 'who') box.innerHTML = '<ul class="jbook">' + who.map(function (p) { return '<li tabindex="0" data-nav><i class="jface" style="' + (p.face ? bgOf(p.face) : 'background-image:url(&quot;../' + esc(p.chibi) + '&quot;);background-size:150% auto;background-position:50% 0') + '"></i><div><b>' + esc(p.name) + '</b>' + ps(p.lines) + '</div></li>'; }).join('') + '</ul>';
      if (jAt === 'beast') box.innerHTML = '<ul class="jbook beasts">' + beasts.map(function (b) { return '<li tabindex="0" data-nav><img src="../' + esc(b.image) + '" alt=""><div><b>' + esc(b.name) + '</b>' + ps(b.lines) + '</div></li>'; }).join('') + '</ul>';
      if (jAt === 'scrap') box.innerHTML = '<ul class="jscraps">' + scraps.map(function (s) { return '<li tabindex="0" data-nav style="background-image:url(&quot;../' + esc(s.paper) + '&quot;)"><b>' + esc(s.title) + '</b><p>' + esc(s.text) + '</p></li>'; }).join('') + '</ul>';
      return;
    }
    var tag = { todo: 'まだ', doing: '途中', done: '解けた' };
    var list = '';
    if (jAt === 'mini') list = minis.map(function (m) { return card({ kind: 'mini', id: m.id, title: m.title, thumb: m.thumb ? '../' + m.thumb : '', sub: esc(m.best ? 'いちばんの記録 ' + m.best + ' 点' + (m.rank ? '・' + m.rank : '') : (m.note || 'まだ記録なし')), act: '遊ぶ' }); }).join('');
    if (jAt === 'nazo') list = books.map(function (b) { return card({ kind: 'book', id: b.id, title: b.title, thumb: b.thumb ? '../' + b.thumb : '', sub: b.again ? '第1章の推理・何度でも' : 'ミステリーページ・' + tag[b.state], act: b.again ? 'もう一度' : b.state === 'done' ? '読み返す' : '開く' }); }).join('');
    if (jAt === 'fight') list = fights.filter(function (k) { return SR.encounters[k]; }).map(function (k) { var e = SR.encounters[k], t0 = e.party && SR.enemyTypes[e.party[0]], img = e.img || (e.imgs && e.imgs[0]) || (t0 && t0.img); return card({ kind: 'fight', id: k, title: e.fname || e.foeName || e.name, thumb: img ? 'img/enemies/' + img + '.png' : '', pix: true, sub: /^ch1/.test(k) ? '第1章' : '', act: '再戦' }); }).join('');
    var empty = { mini: 'まだ遊んだミニゲームがない。', nazo: 'まだ謎解きの本がない。', fight: 'まだ勝った戦いがない。勝つと、ここから何度でも戦える。' };
    box.innerHTML = (jAt === 'fight' ? jHow(J && J.tuts) : '') + (list ? '<ul class="jlist">' + list + '</ul>' : '<p class="jempty">' + empty[jAt] + '</p>');
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#questBox [data-jt]'); if (!b) return; SR.sound.se('ok'); jGo(b.getAttribute('data-jt')); });
  /* 手記の章を開く・目次へもどる。カーソルと、ブラウザの選択を同じ物に合わせる（前は「目次へ」と札の2つが同時に光っていた。779-790） */
  function jGo(to) {
    var jFrom = jAt; jAt = to; drawQuests(true);
    var el = (to === 'toc' ? document.querySelector('#questBox [data-jt="' + jFrom + '"]') : document.querySelector('#questBox .jcard, #questBox .qmap')) || document.querySelector('#questBox [data-nav]') || document.querySelector('#pg-quest .mback');
    nav.to(el); if (el && el.focus) el.focus();
  }
  /* 章の中では、左上の「戻る」が「目次へ」になる（前は「戻る」と「目次へ」が並び、「戻る」は目次をとばしてメニューまでもどった。779-790） */
  $('title').addEventListener('click', function (e) { if (jAt === 'toc' || !e.target.closest('#pg-quest [data-back]')) return; e.stopImmediatePropagation(); e.preventDefault(); SR.sound.se('back'); jGo('toc'); }, true);
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#questBox .jcard'); if (!b) return; SR.sound.se('ok'); try { parent.postMessage({ type: 'sr-journal', kind: b.getAttribute('data-jk'), id: b.getAttribute('data-jid') }, location.origin); } catch (er) {} });
  function drawTrip(box) {
    var list = []; try { list = (parent && parent.SR_QUESTS) ? parent.SR_QUESTS() : []; } catch (e) { list = []; }
    var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var tag = { todo: 'まだ', doing: '進行中', done: 'すんだ' };
    // 羽根ペンの印（2026-11-30 サニー「クエストのアイコン 羽根ペン、メインとサブで分けて」）：メイン＝朱色の羽根に金のペン先、サブ＝藍色の羽根に銀のペン先（仮の印。絵は美術・演出室へ依頼中）
    /* 色（2026-11-30 サニー「金の羽根ペンがメインクエスト、白がサブクエスト」。フィールドのしるしと同じ） */
    var quill = function (kind) { return '<img class="qq" alt="" src="../assets/ui/menu/quest_quill_' + (kind === 'main' ? 'main' : 'sub') + '.webp">'; };   /* 美術・演出室の羽根ペン（金＝メイン、白＝サブ） */
    var one = function (q) { return '<div class="qe ' + q.kind + (q.state === 'done' ? ' done' : '') + (q.thumb ? ' hasthumb' : '') + '">' + (q.thumb ? '<img class="qthumb" src="../' + esc(q.thumb) + '" alt="">' : '') + '<h4>' + quill(q.kind) + (q.kind === 'main' && q.state !== 'done' ? '' : '<i>' + tag[q.state] + '</i>') /* メインの札は見出し「メインクエスト」とかさなるので出さない（すんだ印だけ。2026-12-05 自動改善） */ + esc(q.title) + '</h4><p class="qg"><b>目当て</b>' + esc(q.goal) + '</p>' + (q.done && q.done.length ? '<ul class="qd">' + (q.done.length > 3 ? '<li class="qmore"><details><summary data-nav>ほか' + (q.done.length - 2) + 'つ済み</summary><ul class="qd">' + q.done.slice(0, -2).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></details></li>' /* 押すと前の手順も読める（2026-12-04 自動改善） */ : '') + q.done.slice(q.done.length > 3 ? -2 : 0).map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>' : '') /* 済んだ手順は最後の2つだけ（ほかはたたむ。2026-12-03：12行並んで頁が画面の2倍に） */ + '</div>'; };
    var main = list.filter(function (q) { return q.kind === 'main'; }), sub = list.filter(function (q) { return q.kind === 'sub' && !/^(book|case):/.test(q.id || ''); }); /* 本の謎・短編は「謎解きの手記」へ（2026-12-05） */
    sub.sort(function (a, b) { var o = { doing: 0, todo: 1, done: 2 }; return o[a.state] - o[b.state]; });
    /* メインクエストの相手がいる所を、地図で見る（2026-11-30 自動改善） */
    var TM = null; try { TM = parent && parent.SR_TOWN_MAP ? parent.SR_TOWN_MAP() : null; } catch (e) { TM = null; }
    var mapBtn = TM && TM.mainAt ? '<button type="button" class="btn mini qmap" data-nav data-help="目当ての相手がいる所を、地図で見るよ。">地図で見る</button>' : '';
    if (mapBtn) main = main.map(function (q) { return q.state === 'done' ? q : Object.assign({}, q, { _map: true }); });
    var faceH = (TM && TM.mainFaces || []).filter(Boolean).map(function (mf) { return '<i class="qface" aria-hidden="true" style="background-image:url(&quot;../' + String(mf.src).replace(/["<>&]/g, '') + '&quot;);background-size:' + mf.size[0] + 'px ' + mf.size[1] + 'px;background-position:' + mf.pos[0] + 'px ' + mf.pos[1] + 'px"></i>'; }).join(''); /* 目当ての相手の顔（2026-12-04 自動改善） */
    var one0 = one; one = function (q) { var h = one0(q); if (q._map) h = h.replace('</p>', '</p>' + mapBtn); if (q._map && faceH) h = h.replace('<b>目当て</b>', '<b>目当て</b>' + faceH);
      if (/^book:/.test(q.id || '')) h = h.replace('</p>', '</p><button type="button" class="btn mini qbook" data-nav data-book="' + esc(q.id.slice(5)) + '" data-help="この本を開くよ。続きから読めるよ。">' + (q.state === 'done' ? '読み返す' : '本を開く') + '</button>'); /* 手記から本の謎を開く（2026-11-30） */
      if (/^case:/.test(q.id || '') && q.state !== 'done') h = h.replace('</p>', '</p><button type="button" class="btn mini qshelf" data-nav data-help="本棚を開くよ。短編はそこから読めるよ。">本棚を開く</button>'); /* 短編は本棚から（2026-11-30） */
      return h; };
    box.innerHTML = (main.length ? '<h3 class="qk main">' + quill('main') + 'メインクエスト</h3>' + main.map(one).join('') : '') + (sub.length ? '<h3 class="qk sub">' + quill('sub') + 'サブクエスト</h3>' + sub.map(function (q, i) { var nD = sub.filter(function (x) { return x.state === 'done'; }).length; return (q.state === 'done' && (i === 0 || sub[i - 1].state !== 'done') && nD >= 2 ? '<p class="qdk"><span>すんだ件 ' + nD + '</span></p>' : '') + one(q); }).join('') : '')   /* 済んだ件の前に細い区切り（今やる件との境が、ひと目で分かる。2026-12-04） */ + (list.length ? '' : '<p>まだ何も書かれていない。</p>');
  }
  /* 持ち物の「地図で見る」：店のある区画を大きく開く。いまと別の地方なら、その地方の地図で（2026-11-30） */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.qshelf'); if (!b) return; SR.sound.se('ok'); try { parent.postMessage({ type: 'sr-shelf' }, location.origin); } catch (er) {} }); /* 手記の「本棚を開く」 */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.qbook'); if (!b) return; SR.sound.se('ok'); try { parent.postMessage({ type: 'sr-book', id: b.getAttribute('data-book') }, location.origin); } catch (er) {} }); /* 手記の「本を開く」：メニューを閉じて、その本を開く（フィールドの sr-book） */
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('.qthumb'); if (!t) return; var q = t.closest('.qe'); var b = q && q.querySelector('.qbook, .qshelf'); if (b) b.click(); }); /* 札の絵を押しても、その札の「本を開く・本棚を開く」と同じ（指で押しやすい大きな的。2026-12-03） */
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.itmap'); if (!b) return; var TM = null; try { TM = parent.SR_TOWN_MAP(); } catch (er) {} if (!TM || !TM.shops) return; var id = Object.keys(TM.shops)[0]; if (!id) return;
    var reg = TM.region; ['norn', 'erde', 'kingsroad'].some(function (r) { var X = null; try { X = parent.SR_TOWN_MAP(r); } catch (er) {} if (X && X.region === r && X.cells.some(function (c) { return c.id === id; })) { reg = r; return true; } return false; });
    SR.sound.se('ok'); mapOpen = id; goPage('map'); if (reg !== TM.region) { mapRegion = reg; mapOpen = id; drawTownMap(); } });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.qmap'); if (!b) return; var TM = null; try { TM = parent.SR_TOWN_MAP(); } catch (er) {} if (!TM || !TM.mainAt) return; mapRegion = TM.mainRegion; mapOpen = TM.mainAt; SR.sound.se('ok'); goPage('map'); });
  function goPage(p) {
    if (p !== 'items') shopOpen = null;
    if (p === 'items') setTimeout(drawItems, 0);
    var fromPage = $('title').getAttribute('data-page'); $('title').setAttribute('data-page', p); var pgEl = document.getElementById('pg-' + p); if (pgEl) pgEl.scrollTop = 0;
    try { sessionStorage.setItem('sr-page', p); } catch (e) {}
    if (p === 'book') drawLoadout();
    if (p === 'settings') drawDev();
    if (p === 'status') { if ($('statusBox')) $('statusBox').removeAttribute('data-sel'); drawStatus(); }   // 開くたびに登場の動き
    if (p === 'menu') drawMenu();
    if (p === 'dev') drawDevMenu();
    if (p === 'quest') drawQuests();
    if (p === 'map') { mapRegion = null; drawTownMap(); }
    requestAnimationFrame(fitPage);
    lastMode = null; nav.refresh();
    if (p === 'items') setTimeout(function () { firstAim(p, fromPage); }, 0); else firstAim(p, fromPage);
  }
  /* キー・コントローラーで頁を開いたときのカーソル（2026-12-09 自動改善：いつも「戻る」に乗っていて、続けて A を押すと戻ってしまった）：頁の最初の項目へ。地図は今いる所、メニューへ戻ったら今いた頁の札へ */
  function firstAim(p, from) {
    if (!FIELD || !document.body.classList.contains('kbd')) return;
    var el = p === 'menu' ? (from === 'status' ? document.querySelector('#menuParty [data-member="' + $('statusBox').getAttribute('data-sel') + '"]') : document.querySelector('#title .rcmd[data-page="' + from + '"]')) : p === 'status' ? document.querySelector('#statusBox [data-stsel].on') /* 見ている人の顔から。もどったら、その人の札へ（779-772） */ : p === 'map' ? document.querySelector('#mapBox .tm-cell.here') : p === 'quest' && jPick && document.querySelector('#questBox .jcard[data-jid="' + jPick + '"]') ? document.querySelector('#questBox .jcard[data-jid="' + jPick + '"]') /* 手記から開いた本・ミニゲームを閉じたら、その札へ（779-790） */ : nav.items().filter(function (e) { return e.closest('#pg-' + p) && !e.matches('.mback,.itmap'); })[0];
    if (p === 'quest') jPick = '';
    nav.to(el || document.querySelector('#pg-' + p + ' .mback'));
  }
  $('title').addEventListener('click', function (ev) {
    var s = ev.target.closest('[data-stsel]');
    if (s) { try { sessionStorage.setItem('sr-status-sel', s.getAttribute('data-stsel')); } catch (e) {} SR.sound.se('ok'); drawStatus(); nav.refresh(); return; }
  });
  /* メニューの左の仲間を押すと、その人のステータスへ（2026-11-30 サニー「ステータスと隊列は左をタップしたら確認したり変えられるように」）。隊列はステータスの上の「隊列を変える」から */
  $('title').addEventListener('click', function (ev) { var m = ev.target.closest('#menuParty [data-member]'); if (!m) return; try { sessionStorage.setItem('sr-status-sel', m.getAttribute('data-member')); } catch (e) {} SR.sound.se('ok'); goPage('status'); });
  $('title').addEventListener('click', function (ev) { var b = ev.target.closest('[data-lvup]'); if (!b) return; SR.level.up(b.getAttribute('data-lvup')); SR.sound.se('ok'); drawStatus(); nav.refresh(); });
  $('title').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-page]'); if (b && b.tagName === 'BUTTON') { SR.sound.se(b.hasAttribute('data-back') ? 'back' : 'ok'); goPage(b.getAttribute('data-page')); return; }
    if (ev.target.closest('[data-start]')) start();
  });
  (function () {   // 夜空の星（星環は空を横切る緩い弧の帯。輪や円にはしない）
    var g = document.querySelector('#title .stars'), h = '', r = 7;
    function rnd() { r = (r * 16807) % 2147483647; return r / 2147483647; }
    for (var i = 0; i < 140; i++) h += '<circle cx="' + (rnd() * 1200).toFixed(1) + '" cy="' + (rnd() * 520).toFixed(1) + '" r="' + (rnd() * 1.4 + .3).toFixed(2) + '" opacity="' + (rnd() * .7 + .2).toFixed(2) + '"/>';
    if (g) g.innerHTML = h;
    var p0 = null; try { p0 = sessionStorage.getItem('sr-page'); } catch (e) {}
    if (p0 && document.getElementById('pg-' + p0)) { $('title').setAttribute('data-page', p0); setTimeout(function () { try { if (p0 === 'menu') drawMenu(); else if (p0 === 'status') drawStatus(); else if (p0 === 'dev') drawDevMenu(); else if (p0 === 'help') paginateHelp(); else if (p0 === 'book') drawLoadout(); else if (p0 === 'items') drawItems(); } catch (e) {} }, 0); }
  })();

  function start() {
    var encKey = pick.enc;
    if (encKey === 'random') { var keys = Object.keys(SR.encounters).filter(function (k) { return !SR.encounters[k].random; }); encKey = keys[Math.floor(Math.random() * keys.length)]; }
    var coLv;
    if (colo) {   // 2026-11-22 コロシアム：コースの順に。敵Lvは平均Lv＋2戦ごとに1
      var CC = SR.COLO[colo.key];
      encKey = CC.endless ? CC.pool[Math.floor(Math.random() * CC.pool.length)] : CC.rounds[colo.round];
      coLv = colo.baseLv + Math.floor(colo.round / 2);
    }
    var chainOn = !colo && SR.party && !SR.isBossEnc(encKey);   // 通常戦は連戦（HP・MPを引きつぐ）。ボス戦は全回復で始まる
    if (!colo && SR.party && !chainOn) SR.party.rest();
    B = new SR.Battle({ kit: pick.kit, encounter: encKey, tune: pick.tune, seed: (Date.now() & 0xffffffff) >>> 0,
      bag: colo ? colo.bag : SR.bag ? SR.bag.carry() : null,   // アイテムは1種類3個まで持っていく（コロシアムは最初に持っていった分を使い回す）
      carry: colo ? colo.carry : chainOn ? SR.party.carry() : null, mpRegenMul: colo || chainOn ? SR.chainMpRegen : 1, enemyLv: coLv });
    $('title').classList.add('hidden'); $('battle').classList.remove('hidden');
    $('log').innerHTML = ''; lastCmds = null; prevBar = {};
    var coloTag = colo ? 'コロシアム「' + SR.COLO[colo.key].name + '」' + (colo.round + 1) + '戦目・敵Lv' + coLv + '　' : '';
    logLine(coloTag + (FIELD && SR.encounters[encKey].fname || SR.encounters[encKey].name) + '／' + (FIELD && SR.tunes[pick.tune].fname || SR.tunes[pick.tune].name), 's');
    SR.sound.playBgm(B.isBoss || SR.encounters[encKey].bgm === 'boss' ? 'boss' : 'normal');
    st.mode = 'intro'; st.actor = null; draw();
    var io = $('intro'), en = (colo ? (colo.round + 1) + '戦目　' : '') + (FIELD && SR.encounters[encKey].fname || SR.encounters[encKey].name);
    if (io && $('battle').classList.contains('hd')) {
      io.innerHTML = '<div class="lb t"></div><div class="lb b"></div><div class="ln"></div><div class="nm"><small>ENCOUNTER</small><b>' + en + '</b></div><div class="go">BATTLE START</div><div class="fl"></div>';
      io.classList.remove('hidden'); void io.offsetWidth; io.classList.add('on'); $('battle').classList.add('intro-on');
      if (SR.stage3d && SR.stage3d.intro) SR.stage3d.intro(3);
      setTimeout(function () { if (SR.sound.se) SR.sound.se('boost'); }, 2000);
      setTimeout(function () { io.classList.add('hidden'); io.classList.remove('on'); $('battle').classList.remove('intro-on'); newTurn(); }, 3000);
    } else newTurn();
  }
  // 音のオン・オフ（タイトルと戦闘画面の両方）
  function drawSnd() {
    var s = SR.sound.state();
    document.querySelectorAll('[data-snd]').forEach(function (b) {
      var k = b.getAttribute('data-snd');
      b.textContent = (k === 'bgm' ? 'BGM ' : '効果音 ') + (s[k] ? 'オン' : 'オフ');
      b.classList.toggle('off', !s[k]);
    });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-snd]'); if (!b) return;
    SR.sound.toggle(b.getAttribute('data-snd')); drawSnd();
  });
  drawSnd();
  // 全画面（できる端末では横向きに固定）。iPhone は全画面にできないのでボタンを隠す。
  (function () {
    var de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
    var btns = document.querySelectorAll('[data-fs]');
    function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement; }
    function drawFs() { btns.forEach(function (b) { b.textContent = fsEl() ? '全画面をやめる' : '全画面'; }); }
    if (!req) { btns.forEach(function (b) { b.style.display = 'none'; }); return; }
    document.addEventListener('click', function (ev) {
      if (!ev.target.closest('[data-fs]')) return;
      document.querySelectorAll('.sndbox.open').forEach(function (x) { x.classList.remove('open'); });   // 2026-11-22 サニー：全画面を選んだら右上のメニューは閉じる
      if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      try {
        var p = req.call(de);
        var lock = function () { try { var q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } catch (e) {} };
        if (p && p.then) p.then(lock).catch(function () {}); else lock();
      } catch (e) {}
    });
    document.addEventListener('fullscreenchange', drawFs); document.addEventListener('webkitfullscreenchange', drawFs);
    // 開いてすぐは全画面にできない（ブラウザのきまり）。スマホでは最初に画面をさわったときに全画面にする（1回だけ）
    document.addEventListener('pointerup', function first(ev) {
      if (ev.pointerType !== 'touch' && ev.pointerType !== 'pen') return;
      document.removeEventListener('pointerup', first, true);
      if (fsEl() || (ev.target.closest && ev.target.closest('[data-fs]'))) return;
      if (window.parent !== window) return; // フィールドの上に重ねて開いたとき（メニュー・戦闘）は、全画面はゲーム全体（親）にまかせる。ここで全画面にすると、「戻る」で閉じたとき全画面ごと解けた（2026-11-26 夜 サニー「戻るボタンで勝手に全画面が戻る」）
      try { var p = req.call(de); var lock = function () { try { var q = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (q && q.catch) q.catch(function () {}); } catch (e) {} }; if (p && p.then) p.then(lock).catch(function () {}); else lock(); } catch (e) {}
    }, true);
  })();
  $('logBtn').onclick = function () { $('battle').setAttribute('data-log', getComputedStyle($('log')).display !== 'none' ? 'shut' : 'open'); };
  $('log').onclick = function () { if (getComputedStyle($('log')).position === 'absolute') $('battle').setAttribute('data-log', 'shut'); };

  // ================= 絵 =================
  // 敵の絵：ぴぽやのポップモンスター素材（img/enemies）。ない場合は仮の絵。
  function beastSVG(e) {
    if (e.img) return '<img class="mon" src="img/enemies/' + e.img + '.png" alt="">';
    return beastFallback(e);
  }
  function beastFallback(e) {
    var col = e.color || '#8b6cd9';
    var glow = e.glow || '#ffe08a';
    return '<svg viewBox="0 0 300 170" aria-hidden="true">' +
      '<defs><radialGradient id="g' + e.id + '" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="' + col + '"/><stop offset="1" stop-color="#1a1430"/></radialGradient></defs>' +
      '<ellipse cx="150" cy="160" rx="110" ry="8" fill="#0008"/>' +
      '<path d="M60 150 C40 110 60 70 105 62 C120 40 180 40 196 62 C240 70 262 110 240 150 Z" fill="url(#g' + e.id + ')" stroke="#0007" stroke-width="3"/>' +
      '<path d="M112 64 L96 18 L130 55 Z M188 64 L204 18 L170 55 Z" fill="' + col + '" stroke="#0007" stroke-width="3"/>' +
      '<path d="M70 150 l10 -22 l10 22 M210 150 l10 -22 l10 22" stroke="#0007" stroke-width="5" fill="none"/>' +
      '<ellipse cx="128" cy="92" rx="11" ry="7" fill="' + glow + '"/><ellipse cx="172" cy="92" rx="11" ry="7" fill="' + glow + '"/>' +
      '<circle cx="128" cy="92" r="3" fill="#1a1430"/><circle cx="172" cy="92" r="3" fill="#1a1430"/>' +
      '<path d="M130 120 Q150 132 170 120" stroke="#0009" stroke-width="4" fill="none"/>' +
      '<path d="M150 40 l6 14 l15 2 l-11 10 l3 15 l-13 -8 l-13 8 l3 -15 l-11 -10 l15 -2 Z" fill="' + glow + '" opacity=".55"/>' +
      '</svg>';
  }

  // ================= 盤面の描画 =================
  function val(u, snap) { return snap && snap[u.id] ? snap[u.id] : { hp: u.hp, maxHp: u.maxHp, mp: u.mp, k: u.k, brk: B.broken(u), form: u.form, st: u.st, bp: u.bp || 0 }; }
  function stIcons(st) { var h = ''; if (!B.statusOn || !st) return h; SR.statusOrder.forEach(function (s) { if (st[s] > 0) h += SR.statusIcon(s, st[s]); }); return h; }
  function weakTag(e) {
    if (!B.statusOn || !e.weak) return '';
    if (!B.weakKnown(e)) return '<span class="badge b-weak unk">？</span>';
    var ws = [e.weak].concat(e.weak2 ? [e.weak2] : []);
    return '<span class="badge b-weak" title="' + ws.map(function (s) { return SR.statuses[s].name; }).join('・') + 'で崩れやすい' + (e.weak2 ? '（片方で1.5倍・両方で2.5倍）' : '') + '">' + ws.map(function (s) { return SR.statusIcon(s); }).join('') + '</span>' +
      (e.kPhen ? Object.keys(e.kPhen).map(function (p) { return '<span class="badge b-weak" title="' + p + 'の技でブレイクゲージが' + e.kPhen[p] + '倍削れる">' + p + '</span>'; }).join('') : '');
  }
  function stLine(a, on) { if (on === undefined) on = B && B.statusOn; if (!on) return ''; var h = ''; if (a.inflict) h += '<span class="stline">' + SR.statusIcon(a.inflict[0], a.inflict[1]) + SR.statuses[a.inflict[0]].name + '+' + a.inflict[1] + 'ターン</span>'; if (a.exploit) h += '<span class="stline ex">' + SR.statusIcon(a.exploit[0]) + SR.statuses[a.exploit[0]].name + '中に' + a.exploit[1] + '倍' + '</span>'; return h ? '<div class="stl">' + h + '</div>' : ''; }
  function catClass(id) { var c = SR.category(id); return c === 'skillAtk' || c === 'brave' ? ' t-atk' : c === 'skillDef' || c === 'defend' || c === 'guard' ? ' t-def' : c === 'skillSup' ? ' t-sup' : ''; }
  function pct(a, b) { return Math.max(0, Math.min(100, a / b * 100)); }
  function hpColor(r) { return r > .5 ? 'var(--hp)' : r > .25 ? 'var(--hpLow)' : 'var(--hpCrit)'; }
  // 減った分は白く残って、少し遅れて消える
  var prevBar = {};
  function ghost(key, now, max) {
    var p = prevBar[key], t = Date.now(), from = !p ? now : (p.gT && t - p.gT < 800 ? Math.max(p.g, p.v) : p.v);
    prevBar[key] = { v: now, g: from, gT: p && now < p.v ? t : (p ? p.gT : 0) };
    return from > now ? '<b class="ghost" data-to="' + pct(now, max) + '" style="width:' + pct(from, max) + '%"></b>' : '';
  }
  function bars(u, v) {
    // ブレイクで削れた最大HPは、バーの右端に斜線で残す
    var mh = v.maxHp || u.maxHp, base = u.baseMaxHp || mh, mp = v.mp === undefined ? u.mp : v.mp;
    var cut = base - mh >= 1 ? '<s class="cut" style="width:' + pct(base - mh, base) + '%"></s>' : '';
    return '<div class="bar">' + ghost(u.id + 'h', v.hp, base) + '<i style="width:' + pct(v.hp, base) + '%;background:' + hpColor(v.hp / mh) + '"></i>' + cut + '</div>' +
      '<div class="bar k">' + ghost(u.id + 'k', v.k, u.maxK) + '<i style="width:' + pct(v.k, u.maxK) + '%"></i></div>' +
      (u.hero ? '<div class="bar m">' + ghost(u.id + 'm', mp, u.maxMp) + '<i style="width:' + pct(mp, u.maxMp) + '%"></i></div>' : '') +
      '<div class="nums"><span class="nh"><em>HP </em>' + Math.round(v.hp) + (cut ? '<small>/' + Math.round(mh) + '</small>' : '') + '</span><span class="nk"><em>ブレイクゲージ </em>' + Math.round(v.k) + '</span>' +
      (u.hero ? '<span class="nmp"><em>精神 </em>' + Math.round(mp) + '</span>' : '') + '</div>';
  }
  // 下の帯用：ラベル・バー・数字を1行ずつ
  function hudBars(u, v) {
    var mh = v.maxHp || u.maxHp, base = u.baseMaxHp || mh, mp = v.mp === undefined ? u.mp : v.mp;
    var cut = base - mh >= 1 ? '<s class="cut" style="width:' + pct(base - mh, base) + '%"></s>' : '';
    return '<div class="hr hp"><em>HP</em><div class="bar">' + ghost(u.id + 'h', v.hp, base) + '<i style="width:' + pct(v.hp, base) + '%;background:' + hpColor(v.hp / mh) + '"></i>' + cut + '</div><span>' + Math.round(v.hp) + '</span></div>' +
      '<div class="hr kk"><em>ブレイクゲージ</em><div class="bar k">' + ghost(u.id + 'k', v.k, u.maxK) + '<i style="width:' + pct(v.k, u.maxK) + '%"></i></div></div>' +
      '<div class="hr mm"><em>精神</em><div class="bar m">' + ghost(u.id + 'm', mp, u.maxMp) + '<i style="width:' + pct(mp, u.maxMp) + '%"></i></div><span>' + Math.round(mp) + '</span></div>';
  }
  function pickableIds() {
    if (st.mode === 'idle' || st.mode === 'menu' || st.mode === 'list') return B.actors().map(function (u) { return u.id; });
    if (st.mode === 'target') return targetCands().map(function (u) { return u.id; });
    if (st.mode === 'swap1') return swapOutCands().map(function (u) { return u.id; });
    if (st.mode === 'swap2') return swapInCands().map(function (u) { return u.id; });
    return [];
  }
  function onUnitClick(id) {
    if (st.mode === 'target') return chooseTarget(id);
    if (st.mode === 'swap1') { st.swapOut = id; st.mode = 'swap2'; return draw(); }
    if (st.mode === 'swap2') return doSwap(id);
    if (st.mode === 'idle' || st.mode === 'menu' || st.mode === 'list') return openMenu(B.unit(id));
  }

  function renderField(snap) {
    // 上の行：ターンと予告
    var tl = '<span class="turn">' + B.t + '手目</span>';
    if (!B.outcome) {
      B.enemies.forEach(function (e) {
        if (e.hp <= 0) return;
        if (e.charge === 1) tl += '<span class="chip warn">' + e.name + '：溜め中（次の番に大技）</span>';
        if (e.charge === 2) tl += '<span class="chip warn hot">' + e.name + '：大技が来る！</span>';
      });
    }
    $('topline').innerHTML = tl;
    var can = pickableIds();
    var showOrder = !snap && ["idle", "menu", "list", "target", "swap1", "swap2"].indexOf(st.mode) >= 0;
    var ord = showOrder ? B.previewOrder(8) : (st.mode === "play" && playOrder ? playOrder : []), ordNo = {};
    ord.forEach(function (o, i) { (ordNo[o.id] = ordNo[o.id] || []).push(i + 1); });
    renderOrder(ord);
    function addOrd() {}

    SR.fx.mood(B.enemies.some(function (e) { var v = val(e, snap); return v.brk && v.hp > 0; }),
      B.outcome ? 0 : playMood !== null ? playMood : B.enemies.reduce(function (m, e) { return e.hp > 0 && !B.broken(e) ? Math.max(m, e.charge || 0) : m; }, 0));
    var ea = $('enemyArea'); ea.innerHTML = '';
    B.enemies.forEach(function (e) {
      var v = val(e, snap), d = document.createElement('div');
      d.className = 'unit enemy' + (B.isBoss ? ' boss' : '') + (B.enemies.length > 3 ? ' many' : '') + (v.hp <= 0 ? ' down' : '') + (v.brk ? ' brk' : '') +
        (e.charge && !v.brk && v.hp > 0 ? ' charging' : '');
      var szh = B.seizu && B.seizu.on && B.seizu.heat > 0 && e === B.enemies[0] && v.hp > 0 && !v.brk; if (szh) d.className += ' szheat';   // 星図の綻び：ボスに金のひびが走る（755）
      d.id = 'u-' + e.id;
      var tags = '';
      if (v.brk) tags += '<span class="badge b-brk">ブレイク</span>';
      else if (szh) tags += '<span class="badge b-sz">綻び</span>';
      else if (v.hp > 0 && v.k <= 1) tags += '<span class="badge b-hit">あと一押し</span>';
      if (e.brkN) tags += '<span class="badge b-hit" title="ブレイクした回数。最大ブレイクゲージ-' + Math.round(B.tune.foeStack.k * e.brkN * 100) + '%・受けるダメージ+' + Math.round(B.tune.foeStack.dmg * e.brkN * 100) + '%">崩れ' + e.brkN + (e.brkN >= B.tune.foeStack.max ? '（最大）' : '') + '</span>';
      if (e.charge === 1 && !v.brk) tags += '<span class="badge b-charge">溜め</span>';
      if (e.charge === 2 && !v.brk) tags += '<span class="badge b-charge hot">大技</span>';
      Object.keys(e.aff || {}).forEach(function (s) { var m = e.aff[s]; if (m !== 1) tags += '<span class="badge b-sys' + (m > 1 ? ' good' : '') + '" title="' + s + 'の現象のHPダメージ' + m + '倍">' + s + (m > 1 ? 'に弱い' : 'に強い') + '</span>'; });
      if (e.pressure > 0) tags += '<span class="badge b-buff">重圧</span>';
      if (e.openK > 0) tags += '<span class="badge b-hit">すき</span>';
      (e.tags || []).forEach(function (tg) { tags += '<span class="badge b-form">' + tg + '</span>'; });
      tags += weakTag(e);
      var sti = stIcons(v.st);
      d.innerHTML = beastSVG(e) + '<div class="nm">' + e.name + '</div>' + (sti ? '<div class="sts">' + sti + '</div>' : '') + '<div>' + tags + '</div>' + bars(e, v);
      if (can.indexOf(e.id) >= 0) { d.classList.add('pickable'); d.onclick = function () { onUnitClick(e.id); }; }
      addOrd(d, e.id); ea.appendChild(d);
    });

    var pa = $('partyArea'), ra = $('reserveArea');
    pa.innerHTML = ''; ra.innerHTML = '<div class="lbl">控え（支援' + (B.tune.reserveRegen ? '・回復' : '') + '）</div>';
    B.heroes.slice().sort(function (a, b) { return a.pos - b.pos; }).forEach(function (u) {
      var v = val(u, snap), res = u.pos >= 3, d = document.createElement('div');
      d.className = 'unit ' + (res ? 'reserve' : 'hero') + (v.hp <= 0 ? ' down' : '') + (v.brk ? ' brk' : '');
      d.id = 'u-' + u.id;
      if (!res) d.setAttribute('data-pos', u.pos);
      var tags = '';
      if (u.id === 'N') tags += '<span class="badge b-form">' + SR.formNames[v.form] + '</span>';
      if (u.exposed > 0) tags += '<span class="badge b-charge">無防備</span>';
      if (u.exhausted) tags += '<span class="badge b-charge">燃え尽き</span>';
      if (u.ward > 0) tags += '<span class="badge b-buff">守りの祈り</span>';
      if (v.brk) tags += '<span class="badge b-brk">ブレイク</span>';
      else if (v.hp > 0 && v.k <= 1) tags += '<span class="badge b-hit">あと一押し</span>';
      if (u.aim > 0) tags += '<span class="badge b-buff">照準</span>';
      if (u.kProtect > 0) tags += '<span class="badge b-buff">気力防護</span>';
      if (u.protect > 0) tags += '<span class="badge b-buff">防護</span>';
      if (u.defend > 0) tags += '<span class="badge b-buff">防御</span>';
      tags += stIcons(v.st);
      if (B.boostCfg) tags += bpPips(v.bp !== undefined ? v.bp : u.bp, !snap && cmds[u.id] ? cmds[u.id].boost || 0 : 0);
      var role = '<span class="role r' + (res ? 3 : u.pos) + '">' + (res ? '控え' : ROLE[u.pos]) + '</span>';
      var cmdLine = '';
      if (!res && st.mode !== 'result') {
        if (u.hp <= 0) cmdLine = '<div class="cmd todo">倒れている</div>';
        else if (B.broken(u)) cmdLine = '<div class="cmd todo">ブレイク中</div>';
        else if (u === B.cur && st.mode !== 'play') cmdLine = '<div class="cmd done">いまの番</div>';
        else if (ordNo[u.id]) cmdLine = '<div class="cmd">' + (ordNo[u.id][0] - 1) + '番あと</div>';
      }
      if (res) {
        d.innerHTML = '<div class="pic"><img class="st" src="img/' + SR.img[u.id] + '_stand.webp?v=5" alt=""><img class="fc" src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></div><div>' +
          '<div class="nm">' + role + u.name + '</div>' + tags + bars(u, v) + '</div>';
        addOrd(d, u.id); ra.appendChild(d);
      } else {
        d.innerHTML = '<div class="pic"><img class="st" src="img/' + SR.img[u.id] + '_stand.webp?v=5" alt=""><img class="fc" src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></div>' +
          '<div class="nm">' + role + u.name + '</div><div>' + tags + '</div>' + bars(u, v) + cmdLine;
        addOrd(d, u.id); pa.appendChild(d);
      }
      if (st.actor === u && (st.mode === 'menu' || st.mode === 'list' || st.mode === 'target')) d.classList.add('active');
      if (can.indexOf(u.id) >= 0 && !(st.mode !== 'target' && st.mode.indexOf('swap') < 0 && st.actor === u)) {
        d.classList.add('pickable'); d.onclick = function () { onUnitClick(u.id); };
      }
    });
    requestAnimationFrame(function () { document.querySelectorAll('#field .ghost').forEach(function (g) { g.style.width = g.getAttribute('data-to') + '%'; }); });
  }

  function cmdText(u, c) {
    var a = SR.skills[c.skill];
    var t = c.target ? B.unit(c.target) : null;
    return (a.label || a.id) + (c.boost ? '＋ブースト' + c.boost : '') + (t && B.targetKind(u, c.skill) !== 'none' ? ' → ' + t.name : '');
  }

  // ================= 行動順の帯 =================
  function renderOrder(ord) {
    var box = $('order');
    if (!ord.length) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    box.innerHTML = '<span class="ol">いま</span><div class="otrack">' + ord.map(function (o, i) {
      var icon, tag = '', tcls = 'ot';
      if (o.kind === 'enemy') {
        var e = B.unit(o.id);
        icon = beastSVG(e);
        tag = B.isBoss ? 'ボス' : e.name.replace('敵', '');
        if (o.label === '大技') { tag += ' 大技'; tcls += ' hot'; }
        else if (o.label === '溜め') { tag += ' 溜め'; tcls += ' warm'; }
        else if (o.label === '全体攻撃') tag += ' 全体';
      } else {
        icon = '<img src="img/' + SR.img[o.id] + '_face.jpg?v=6" alt="">';
        tag = o.kind === 'support' ? '支援' : '';
      }
      if (o.label.indexOf('ブレイク明け') === 0) tag = '休み';
      else if (o.label === '動けない') tag = '休み';
      var title = o.name + '：' + o.label;
      return '<div class="oc o-' + o.kind + (o.kind === 'enemy' && o.label === '大技' ? ' hotc' : o.kind === 'enemy' && o.label === '溜め' ? ' warmc' : '') + (i === 0 ? ' cur' : '') + '" title="' + title + '">' +
        '<div class="oi">' + icon + '</div>' + (tag ? '<span class="' + tcls + '">' + tag + '</span>' : '') + '</div>';
    }).join('') + '</div><span class="ol slow">あと</span>';
  }
  var playOrder = null, playActor = null;

  // ================= ログ =================
  // 攻撃先のボタン（魔獣A など）に合わせたら、その敵の名札を金色に光らせる。名前だけでは、どれがどの敵か分からなかった（2026-12-04 自動改善）
  function aimHint(el) {
    document.querySelectorAll('#battle .hdu.aimed, #panel .tgt.aimed, #order .oc.aimed').forEach(function (e) { e.classList.remove('aimed'); });
    var id = el && el.getAttribute && el.getAttribute('data-act') === 'target' ? el.getAttribute('data-id') : null;
    var u = id && document.getElementById('u-' + id); if (u) { u.classList.add('aimed'); el.classList.add('aimed'); document.querySelectorAll('#order .oc[data-u="' + id + '"]').forEach(function (c) { c.classList.add('aimed'); }); }   // 行動順の帯の札にも（いつ動く相手か分かる）
    if (SR.stage3d && SR.stage3d.aim) SR.stage3d.aim(u ? id : null);   // 足もとの陣も金色に
  }
  document.addEventListener('mouseover', function (ev) { var t = ev.target && ev.target.closest && ev.target.closest('[data-act="target"]'); var hu = !t && ev.target && ev.target.closest && ev.target.closest('.hdu.pickable'); if (hu) t = document.querySelector('#panel [data-act="target"][data-id="' + hu.id.slice(2) + '"]'); /* 画面の敵に合わせた時も、同じ名前のボタンを光らせる（2026-12-04） */ if (t) aimHint(t); else if (ev.target && ev.target.closest && ev.target.closest('#panel')) aimHint(document.querySelector('#panel .focus')); });
  function logLine(text, cls) {
    var d = document.createElement('div'); d.className = cls || ''; d.textContent = text;
    var lg = $('log'); lg.appendChild(d); lg.scrollTop = lg.scrollHeight;
  }

  // ================= ターン =================
  // アクティブカウント：番が来た人だけが動く。敵・控えの番は自動で進む。
  var menuAt = 0, MENU_WAIT = 350;   // 番が来てすぐの決定は受けない。敵の動きを早送りした最後の一押しが、そのまま「攻撃」になっていた（779-766）
  function newTurn() {
    if (B.outcome) return finishTurn();
    cmds = {};
    var evs = B.next();
    playOrder = B.previewOrder(8);
    if (B.skip || B.outcome) return play(evs.slice(), newTurn);
    if (B.curKind !== 'hero') { var all = B.autoAct(); return play(all.slice(), newTurn); }
    var go = function () { if (st.auto) { setAuto(B.cur); run(); } else { speed = 1; menuAt = performance.now(); openMenu(B.cur); } };
    if (evs.length) play(evs.slice(), go); else go();
  }

  // ================= 候補 =================
  function targetCands() {
    var u = st.actor, tk = B.targetKind(u, st.skill);
    if (tk === 'enemy') return B.living();
    if (tk === 'allyDown') return B.downFront();
    var ia = SR.skills[st.skill];
    return B.front().filter(function (v) { return v.hp > 0 && (tk !== 'allyOther' || v !== u) && (!ia || !ia.item || B.itemUseful(st.skill, v)); });   // アイテムは効き目のある相手だけ
  }
  function byPos(a, b) { return a.pos - b.pos; }
  function swapOutCands() {
    return B.heroes.filter(function (u) { return B.heroes.some(function (v) { return B.canSwap(u.id, v.id); }); }).sort(byPos);
  }
  function swapInCands() { return B.heroes.filter(function (v) { return B.canSwap(st.swapOut, v.id); }).sort(byPos); }

  // ================= パネル =================
  function draw(snap) {
    renderField(snap);
    var p = $('panel'), h = '';
    var m = st.mode;
    if (m === 'idle') h = idleHTML();
    else if (m === 'menu') h = menuHTML();
    else if (m === 'list') h = listHTML();
    else if (m === 'target') h = targetHTML();
    else if (m === 'swap1' || m === 'swap2') h = swapHTML();
    else if (m === 'play') h = '<h3>' + (B.cur ? B.cur.name + 'の番' : '行動中') + '…</h3><div class="row"><button class="btn" data-nav data-act="fast">早送り</button>' +
      (st.auto ? '<button class="btn primary" data-nav data-act="autoOff">自動をやめる（次の味方の番で止まる）</button>' : '') + '</div>';
    else if (m === 'result') h = resultHTML();
    p.innerHTML = h;
    nav.refresh();
  }
  function supportLine() { return B.supportPlan && B.supportPlan.length ? '<div class="plan">' + B.supportPlan.join('　/　') + '</div>' : ''; }
  function commonButtons() {
    var s = B.swapped
      ? '<button class="btn" data-nav data-act="unswap">' + (B.swapped.front ? '並べ替え' : '交代') + 'を取り消す</button>'
      : '<button class="btn" data-nav data-act="swap"' + ((st.actor && B.heroes.some(function (v) { return B.canSwap(st.actor.id, v.id); }) ? '' : ' disabled')) + '>交代<span class="lg">・並べ替え</span></button>';
    return '<div class="row">' + s +
      '<button class="btn" data-nav data-act="auto">おまかせ<span class="lg">（この番）</span></button>' +
      '<button class="btn" data-nav data-act="autoOn">自動で進める</button></div>';
  }
  // いまの番の人
  function actorTabs() {
    var u = st.actor; if (!u) return '';
    return '<div class="atabs"><div class="atab on"><img src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt="">' +
      '<span><b>' + u.name + 'の番</b><small>MP ' + Math.round(u.mp) + '・ブレイクゲージ ' + Math.round(u.k) + '</small></span></div></div>';
  }
  // ブレイクゲージがこの値以下になると、このターンのうちにブレイクされやすい
  function riskK() { return B.isBoss ? 40 : 15; }
  function costOf(u, id) { var o = B.options(u).find(function (x) { return x.id === id; }); return o ? o.cost || 0 : 0; }
  function warnHTML() {
    var w = [], u = st.actor;
    var ord = B.previewOrder(8), bi = ord.findIndex(function (o) { return o.label === '大技'; }), mine = ord.findIndex(function (o, i) { return i > 0 && u && o.id === u.id; });
    if (bi > 0) w.push(ord[bi].name + 'の大技が' + bi + '番あとに来る' + (mine < 0 || mine > bi ? '（' + (u ? u.name : '') + 'の次の番より先。防御するか、それまでにブレイクさせて止める）' : '（次の番でも間に合う）'));
    if (u && u.k <= riskK()) w.push(u.name + 'はブレイクゲージが残り' + Math.max(0, Math.round(u.k)) + '（ブレイクの危険。防御か交代を）');
    return w.length ? '<div class="warnbox">' + w.map(function (x) { return '<div>' + x + '</div>'; }).join('') + '</div>' : '';
  }
  var lastCmds = null;
  function repeatLast() {
    B.actors().forEach(function (u) {
      var c = lastCmds[u.id]; if (!c || !B.available(u, c.skill)) return;
      var tg = c.target;
      if (B.targetKind(u, c.skill) !== 'none') {
        st.actor = u; st.skill = c.skill;
        var cands = targetCands(); if (!cands.length) return;
        if (!cands.some(function (v) { return v.id === tg; })) tg = cands[0].id;
      }
      cmds[u.id] = { skill: c.skill, target: tg, boost: B.boostable(c.skill) ? Math.min(c.boost || 0, u.bp) : 0 };
    });
    st.mode = 'idle'; st.actor = null; st.skill = null; draw();
  }
  function idleHTML() {
    var h = '<div class="phead"><h3>コマンドを入れる人を選ぶ</h3>' + commonButtons() + '</div>' + warnHTML() + '<div class="who">';
    var firstTodo = B.actors().find(function (u) { return !cmds[u.id]; });
    B.actors().forEach(function (u) {
      var c = cmds[u.id];
      h += '<button class="btn" data-nav' + (u === firstTodo ? ' data-first' : '') + ' data-act="actor" data-id="' + u.id + '"><span><span class="role r' + u.pos + '">' + ROLE[u.pos] + '</span>' + u.name + '</span>' +
        '<small>' + (c ? cmdText(u, c) : '未入力') + '</small></button>';
    });
    if (!B.actors().length) h += '<div class="small">前線で動ける人がいない。交代するか、そのまま行動開始。</div>';
    return h + '</div>' + supportLine();
  }
  function menuHTML() {
    var u = st.actor, opts = B.options(u);
    var brave = opts.find(function (o) { return o.id === 'basic'; });
    var nU = opts.filter(function (o) { return SR.isSkill(o.id) && !SR.isCommon(o.id) && !SR.isLink(o.id); }).length, nC = opts.filter(function (o) { return SR.isSkill(o.id) && SR.isCommon(o.id); }).length, nL = opts.filter(function (o) { return SR.isLink(o.id); }).length;
    var defend = opts.find(function (o) { return o.id === 'defend'; });
    var scan = opts.find(function (o) { return o.id === 'scan'; });
    var h = actorTabs() + '<div class="phead">' + commonButtons() + '</div>' + warnHTML();
    h += boostRow(u);
    h += '<div class="menu4">' +
      '<button class="big t-atk" data-nav data-first data-act="skill" data-id="basic" data-tip="basic"' + (brave.ok ? '' : ' disabled') + '>ブレイブ攻撃<span class="c">' + (brave.cost ? 'MP' + brave.cost : '消費なし') + '</span><span class="d">ブレイクゲージを0にすればブレイク・' + SR.weapons[u.id].name + '（' + SR.weapons[u.id].phen + '）</span></button>' +
      '<button class="big t-uni" data-nav data-act="list" data-id="unique"' + (nU ? '' : ' disabled') + '>' + SR.uniqueName(u.id) + '<span class="c">' + nU + '</span><span class="d">' + SR.names[u.id] + 'だけの技</span></button>' +
      (u.id === 'N' ? '' : '<button class="big t-com" data-nav data-act="list" data-id="common"' + (nC ? '' : ' disabled') + '>' + SR.COMMON_NAME + '<span class="c">' + nC + '</span><span class="d">技の書で覚えた技</span></button>') +
      '<button class="big t-def" data-nav data-act="skill" data-id="defend" data-tip="defend"' + (defend.ok ? '' : ' disabled') + '>防御<span class="c">消費なし</span><span class="d">次の番まで受けるダメージ半分・次の番が早い</span></button>' +
      (scan ? '<button class="big" data-nav data-act="skill" data-id="scan" data-tip="scan"' + (scan.ok ? '' : ' disabled') + '>調べる<span class="c">' + (scan.cost ? 'MP' + scan.cost : '消費なし') + '</span><span class="d">敵の弱点が分かる</span></button>' : '') +
      '</div>';
    var pas = B.passivesOf(u);
    h += '<div class="hint">武器：' + SR.weapons[u.id].name + '（' + SR.weapons[u.id].note + '）</div>';
    if (pas.length) h += '<div class="hint">常時：' + pas.map(function (s) { return s + '（' + SR.passives[s][2] + '）'; }).join('　') + '</div>';
    return h;
  }
  // ブースト：たまっている数（最大2）から、この行動で使う数を選ぶ。威力だけ上がり、回数は同じ。
  function bpPips(n, use) {
    var max = B.boostCfg ? B.boostCfg.max : 0, h = '';
    for (var i = 0; i < max; i++) h += '<i class="' + (i < n - (use || 0) ? 'on' : i < n ? 'use' : '') + '"></i>';
    return '<span class="bp" title="ブースト ' + n + '">' + h + '</span>';
  }
  function boostRow(u) {
    if (!B.boostCfg) return '';
    var h = '<div class="boostrow"><span class="bl">ブースト ' + bpPips(u.bp, st.boost) + '</span>';
    [0, 1, 2].forEach(function (n) {
      var lab = n === 0 ? 'なし' : String(n);
      h += '<button class="btn bbtn' + (st.boost === n ? ' on' : '') + '" data-nav data-act="boost" data-id="' + n + '"' + (n > u.bp ? ' disabled' : '') + '>' + lab + '</button>';
    });
    return h + '<span class="small">' + boostHelp() + '</span></div>';
  }
  function boostHelp() { var m = B.boostCfg.mult; return 'ブレイブ攻撃は回数+1・+2。技は威力×' + m[1] + '・×' + m[2] + '（攻撃・回復・蘇生）'; }
  function boostNote() {
    return B.boostCfg && st.boost ? '　<span class="bnote">ブースト' + st.boost + '</span>' : '';
  }
  // ================= 技の詳しい説明（カーソルを乗せる・長押し） =================
  // 戦闘中は、いまの番の人がその技を使ったときの見込みを敵ごとに出す（ブレイクゲージ・HP・ブレイク・倒せるか）
  // 戦闘中の技の説明：文字を少なく、バーとアイコンで見せる
  function tipBattle(a, u, id) {
    var cost = B.price(u, id) || 0, ph = SR.attackPhen ? SR.attackPhen(u, a) : a.phen;
    var h = '<div class="tbh"><b>' + (a.label || a.id) + '</b><span class="tcost">' + cost + '</span></div><div class="tbi">';
    if (a.link) h += '<span class="tchip"><span class="lkf">' + a.with.map(function (c) { return '<img src="img/' + SR.img[c] + '_face.jpg?v=6" alt="">'; }).join('') + '</span>' + (a.join ? '合わせ技' : '力を借りる') + '</span>';
    if (a.kind === 'attack') {
      h += '<span class="tchip">' + SR.markIcon(a.all || a.scatter ? 'all' : 'aim', '') + (a.all ? '全体' : a.scatter ? 'ばらまき' : '一体') + (a.hits ? ' ×' + a.hits : '') + '</span>';
      SR.phenList(ph).forEach(function (p) { h += '<span class="tchip">' + SR.phenIcon(p) + p + '</span>'; });
      if (a.brave) h += '<span class="tchip brk">' + SR.markIcon('brk', '') + 'ブレイク可</span>';
    }
    if (a.inflict) h += '<span class="tchip">' + SR.statusIcon(a.inflict[0]) + SR.statuses[a.inflict[0]].name + '+' + a.inflict[1] + '</span>';
    if (a.exploit) h += '<span class="tchip"><span class="stexp">' + SR.statusIcon(a.exploit[0]) + '</span>' + SR.statuses[a.exploit[0]].name + 'の相手に×' + a.exploit[1] + '</span>';
    if (a.form) h += '<span class="tchip"><i class="sep sm"></i>' + SR.formNames[a.form] + '</span>';
    var wl = SR.weightLabel(a); if (wl !== '次の番ふつう') h += '<span class="tchip">' + wl.replace('次の番', '次') + '</span>';
    h += '</div>';
    if (a.kind === 'attack') {
      var hits = a.hits || 1;
      h += '<div class="tbm"><span>崩す</span><i><s style="width:' + Math.min(100, a.kd * hits / 70 * 100) + '%"></s></i></div>' +
        '<div class="tbm p"><span>威力</span><i><s style="width:' + Math.min(100, a.hp * hits / 132 * 100) + '%"></s></i></div>';
      var ex = [];
      if (a.finisher) ex.push('ブレイク中に×' + a.finisher);
      if (a.breakBonus) ex.push('ブレイクさせると×' + a.breakBonus);
      if (a.desperate) ex.push('ブレイクゲージが少ないほど強い');
      if (a.allK) ex.push('ブレイクゲージが多いほど強い');
      if (a.recoilTo) ex.push('反動：HP' + Math.round(a.recoilTo * 100) + '%に');
      if (a.teamRecoil) ex.push('反動：前線のHP半分');
      if (a.exhaust) ex.push('次は動けない');
      if (a.expose) ex.push('しばらく無防備');
      if (a.taunt) ex.push('攻撃を引きつける');
      if (a.antiSpell) ex.push('術の相手に崩す×2');
      if (ex.length) h += '<div class="tbx">' + ex.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>';
      var foes = B.living();
      h += '<div class="tbe">';
      foes.forEach(function (e) {
        var r = B.estimate(u.id, id, e.id); if (!r) return;
        var kd = a.scatter ? r.kd / foes.length : r.kd, dmg = Math.round(a.scatter ? r.dmg / foes.length : r.dmg);
        var k0 = r.kNow, k1 = Math.max(0, r.brk ? k0 : k0 - kd), mk = e.maxK || 100;
        var mark = (r.breaks && !a.scatter ? SR.markIcon('brk', 'ブレイクできる') : '') + (r.kills && !a.scatter ? '<span class="ko">KO</span>' : '') +
          (r.aff > 1 ? '<span class="up">▲</span>' : r.aff < 1 ? '<span class="dn">▼</span>' : '');
        h += '<div class="tr"><span class="en">' + e.name + '</span><span class="kb"><i style="width:' + (k1 / mk * 100) + '%"></i><em style="left:' + (k1 / mk * 100) + '%;width:' + ((k0 - k1) / mk * 100) + '%"></em></span><span class="dm">-' + dmg.toLocaleString() + '</span><span class="mk">' + mark + '</span></div>';
      });
      h += '</div>';
    } else h += '<div class="tbd">' + SR.describe(a) + '</div>';
    return h;
  }
  function tipHTML(id, who) {
    var a = SR.skills[id], P = SR.passives[id];
    if (a && a.item) return '<b>' + id + '</b><span class="tk">持ち物' + (B && B.bag ? '・残り' + (B.bag[id] || 0) : '') + '</span><div>' + SR.ITEMS[id].fx + '</div><div class="small">使うと、その人の番はそれで終わる。1つの戦いに' + SR.ITEM_CARRY + '個まで</div>';
    if (!a && P) return document.body.classList.contains('field-page') ? SR.skillCard(id, who) : '<b>' + SR.skillName(id) + '</b><span class="tk">パッシブ・コスト' + P[1] + '</span><div>' + P[2] + '</div>';
    if (!a) {
      var nd = SR.ctreeNode(id);
      return nd ? '<b>' + id + '</b><span class="tk">能力の星</span><div>' + nd.fx + '</div>' : '';
    }
    var inBattle = B && st.mode !== 'title' && !$('battle').classList.contains('hidden');
    var u = inBattle && st.actor && (!who || who === st.actor.id) ? st.actor : null;
    if (!inBattle && document.body.classList.contains('field-page')) return SR.skillCard(id, who);   // メニュー（技の書・編成）では技の札で
    if (u && $('battle').classList.contains('hd')) return tipBattle(a, u, id);
    var wid = u ? u.id : who, cat = SR.typeLabel[SR.category(id)] || ({ light: '基本攻撃', brave: 'ブレイブ攻撃', defend: '防御', scan: '調べる' })[SR.category(id)] || '';
    var cost = u ? B.price(u, id) : a.cost;
    var h = '<b>' + (a.label || a.id) + '</b><span class="tk">' + cat + '・MP' + (cost || 0) + '・' + SR.weightLabel(a) + '</span>';
    h += '<div>' + SR.describe(a) + '</div>';
    if (a.link) h += '<div class="tl">' + a.with.map(function (c) { return SR.names[c] + '（段' + a.need[c] + '）'; }).join('・') + 'と・' + (a.join ? '合わせ技' : '力を借りる') + '</div><div class="tl">' + (SR.growth.hasLink(id) ? '使える' : SR.growth.linkWhy(id)) + '</div>';
    var ph = wid && SR.attackPhen ? SR.attackPhen({ id: wid }, a) : a.phen;
    if (a.kind === 'attack' && ph && SR.phenText(ph) !== SR.phenText(a.phen)) h += '<div class="tl">現象：' + SR.phenText(ph) + (wid && SR.weapons[wid] && (a.id === 'basic' || a.id === 'light') ? '（' + SR.weapons[wid].name + '）' : '') + '</div>';
    if (a.inflict) h += '<div class="tl">付ける状態：' + SR.statuses[a.inflict[0]].name + '（' + a.inflict[1] + 'ターン）・' + SR.statuses[a.inflict[0]].fx + '</div>';
    if (a.exploit) h += '<div class="tl">活かす状態：' + SR.statuses[a.exploit[0]].name + 'の相手に威力' + a.exploit[1] + '倍</div>';
    if (u && a.kind === 'attack') {
      var foes = B.living();
      h += '<div class="tl">見込み（' + (a.all ? '敵全体に当たる' : a.scatter ? '敵にばらまく・一体あたり' : '選んだ一体に当たる') + '）</div><table class="est">';
      foes.forEach(function (e) {
        var r = B.estimate(u.id, id, e.id); if (!r) return;
        var kd = Math.round(a.scatter ? r.kd / foes.length : r.kd), dmg = Math.round(a.scatter ? r.dmg / foes.length : r.dmg);
        var notes = [];
        if (r.brk) notes.push('ブレイク中');
        else if (r.breaks && !a.scatter) notes.push('<em>ブレイクできる</em>');
        else if (!a.brave && r.kNow - kd <= 1) notes.push('あと一押しにできる');
        if (r.kills && !a.scatter) notes.push('<em>倒せる</em>');
        if (r.aff > 1) notes.push('よく効く'); else if (r.aff < 1) notes.push('効きにくい');
        if (e.weak && B.weakKnown(e) && a.inflict && (a.inflict[0] === e.weak || a.inflict[0] === e.weak2)) notes.push('弱点の状態を付けられる');
        h += '<tr><td>' + e.name + '</td><td>ブレイクゲージ ' + Math.round(r.kNow) + '<i class="sep sm"></i>' + Math.max(0, Math.round(r.kNow - (r.brk ? 0 : kd))) + '</td><td>HP -' + dmg.toLocaleString() + '</td><td>' + notes.join('・') + '</td></tr>';
      });
      h += '</table><div class="tl sm">見込みはおおよそ。暗闇で外れることや、ブーストは入っていない</div>';
    }
    if (u && (a.kind === 'heal')) h += '<div class="tl">回復量 ' + Math.round(a.amount * (SR.hpScale || 1) * (u.gs || 1) * (u.hf || 1)) + (a.allies ? '（前線全員）' : '') + '</div>';
    if (who && !u && SR.ctreeNode(id) && SR.growth) {
      var gw = SR.growth.has(who, id) ? '覚えた' : SR.growth.why(who, id);
      h += '<div class="tl">' + SR.names[who] + '：' + gw + '</div>';
    }
    return h;
  }
  /* 技の書の右の欄：まだ覚えていない札を選んだ時だけ、覚え方を一行（札の上からは消したので、ここで言う。2026-12-05 自動改善） */
  function bkLockNote(s, who) {
    if (!FIELD || !s || !who) return '';
    var G = SR.growth;
    var u = SR.skills[s] && SR.skills[s].owner === who;
    var got = u ? (G.hasU(who, s) || (SR.uniqueStart[who] || []).indexOf(s) >= 0) : SR.passives[s] ? (G.hasP(who, s) || (SR.passiveStart[who] || []).indexOf(s) >= 0 || !!(SR.statPassive && SR.statPassive[s])) : true;
    return got ? '' : '<div class="small bk-tip bk-evnote">サブクエスト・イベントで覚える</div>';
  }
  var tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.className = 'hidden'; document.body.appendChild(tipEl);
  var tipFor = null, tipTimer = 0, tipSuppress = false;
  /* フィールド側の「逃げる」（左上）の下のはし。説明の窓を、その下から出す（スマホ横で重なっていた。779-770） */
  function fleeBottom() { try { var f = FIELD && window.frameElement && window.frameElement.parentNode.querySelector('#battle-back'); return f && f.offsetParent !== null ? f.getBoundingClientRect().bottom - window.frameElement.getBoundingClientRect().top : 0; } catch (e) { return 0; } }
  /* キーボード・コントローラーのカーソルでも、技・持ち物の説明と当たった時の見込みを出す（779-770。前はマウスをのせた時だけ） */
  var keyTip = false;
  function cursorTip(el) {
    var on = document.body.classList.contains('kbd') && st.mode === 'list' && el && el.classList.contains('sk') && el.hasAttribute('data-tip');
    if (on) { if (tipFor !== el) { showTip(el); previewSkill(el.getAttribute('data-id')); } keyTip = true; }
    else if (keyTip) { keyTip = false; hideTip(); }
  }
  function showTip(el) {
    /* 技の書の札の一覧（その人の技・パッシブ）：浮かぶ窓ではなく、右の欄に出す（2026-11-30 サニー） */
    var pk = el.closest('.bk-grid') ? document.getElementById('bkPick') : null;
    if (pk) { var psid = el.getAttribute('data-tip'); if (lo.pick !== psid || !pk.querySelector('.skc')) { lo.pick = psid; pk.innerHTML = SR.skillCard(psid, el.getAttribute('data-tipwho')) + bkLockNote(psid, el.getAttribute('data-tipwho')); pk.scrollTop = 0; Array.prototype.forEach.call(document.querySelectorAll('.bk-grid .node.picked'), function (n) { n.classList.remove('picked'); }); el.classList.add('picked'); } tipEl.classList.add('hidden'); tipFor = el; return; }
    var html = tipHTML(el.getAttribute('data-tip'), el.getAttribute('data-tipwho')); if (!html) return;
    tipEl.innerHTML = html; tipEl.classList.remove('hidden'); tipFor = el;
    var r = el.getBoundingClientRect(), tw = Math.min(420, window.innerWidth - 16); tipEl.style.width = tw + 'px';
    var th = tipEl.offsetHeight, x = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2));
    var y = r.top - th - 8; if (y < 8) y = Math.min(window.innerHeight - th - 8, r.bottom + 8);
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
    tipEl.classList.toggle('hdtip', !!el.closest('#battle.hd'));
    if (el.closest('#battle.hd')) {   // 戦闘中は、左の決まった場所に出す（押す所や敵をかくさない）
      var br = $('battle').getBoundingClientRect();
      tw = Math.min(420, Math.max(240, br.width * .38)); tipEl.style.width = tw + 'px';
      tipEl.style.left = (br.left + br.width * .016) + 'px'; tipEl.style.top = Math.max(br.top + br.height * .13, fleeBottom() + 8) + 'px';
      tipEl.style.maxHeight = (br.height * .66) + 'px';
    } else tipEl.style.maxHeight = '';
  }
  function hideTip() { var hadSk = tipFor && tipFor.getAttribute && tipFor.getAttribute('data-act') === 'skill'; tipEl.classList.add('hidden'); tipFor = null; if (hadSk) previewSkill(null);document.querySelectorAll('#battle .armed').forEach(function (x) { x.classList.remove('armed'); }); }
  document.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var el = e.target.closest && e.target.closest('[data-tip]'); if (el && el !== tipFor) { showTip(el); if (el.getAttribute('data-act') === 'skill' && el.closest('#battle')) previewSkill(el.getAttribute('data-id')); } else if (!el && tipFor) hideTip(); });
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') return;
    var el = e.target.closest && e.target.closest('[data-tip]'); clearTimeout(tipTimer); if (!el) { hideTip(); return; }
    if (el.closest('.bk-grid') && document.getElementById('bkPick')) { showTip(el); return; } /* 札の一覧は、押したらすぐ右の欄に出す（長押しを待たない） */
    var sx = e.clientX, sy = e.clientY;
    tipTimer = setTimeout(function () { showTip(el); tipSuppress = true; }, 450);   // 長押しで出す（そのときは押したことにしない）
    function cancel(ev) { if (ev.type === 'pointermove' && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return; clearTimeout(tipTimer); document.removeEventListener('pointermove', cancel); document.removeEventListener('pointerup', cancel); document.removeEventListener('pointercancel', cancel); if (ev.type !== 'pointermove' && tipFor) setTimeout(function () { if (!document.querySelector('#battle .armed')) hideTip(); }, 1600); }
    document.addEventListener('pointermove', cancel); document.addEventListener('pointerup', cancel); document.addEventListener('pointercancel', cancel);
  });
  document.addEventListener('click', function (e) { if (tipSuppress) { tipSuppress = false; e.stopPropagation(); e.preventDefault(); } }, true);
  // タッチでは、技は1回目で説明、2回目で繰り出す（マウスはカーソルを乗せれば説明が出るので1回で出す）
  var lastPtr = 'mouse';
  document.addEventListener('pointerdown', function (e) { lastPtr = e.pointerType || 'mouse'; }, true);
  document.addEventListener('keydown', function () { lastPtr = 'key'; }, true);
  document.addEventListener('click', function (e) {
    if (lastPtr !== 'touch' && lastPtr !== 'pen') return;
    var el = e.target.closest && e.target.closest('#battle [data-act="skill"][data-tip]');
    if (!el || el.disabled) return;
    if (tipFor !== el) {
      e.stopPropagation(); e.preventDefault();
      document.querySelectorAll('#battle .armed').forEach(function (x) { x.classList.remove('armed'); });
      showTip(el); el.classList.add('armed'); previewSkill(el.getAttribute('data-id'));
      if (SR.sound && SR.sound.se) SR.sound.se('ok');
    } else { hideTip(); }
  }, true);
  document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-tip]')) e.preventDefault(); });
  function skillButton(o) {
    var a = o.skill, h = '<button class="sk' + catClass(o.id) + '" data-nav data-act="skill" data-id="' + o.id + '" data-tip="' + o.id + '"' + (o.ok ? '' : ' disabled') + '>';
    var nm = a.label || a.id;
    h += '<b' + (nm.length > 7 ? ' class="nlong xl"' : nm.length > 4 ? ' class="nlong"' : '') + '>' + nm + '</b>';
    var costH = '<span class="c' + (nm.length > 6 ? ' inrow' : '') + '">' + (o.cost ? o.cost : '0') + '</span>';   // 名前が長い技は、数字をアイコンの行の右はしへ
    if (nm.length <= 6) h += costH;
    if (a.link) h += '<span class="lkf">' + a.with.map(function (c) { return '<img src="img/' + SR.img[c] + '_face.jpg?v=6" alt="' + SR.names[c] + '">'; }).join('') + '</span>';
    var tags = SR.typeBadge(o.id), foes = B.living();
    if (B.statusOn && a.inflict && foes.some(function (e) { return (e.weak === a.inflict[0] || e.weak2 === a.inflict[0]) && B.weakKnown(e); })) tags = '<span class="badge b-hit">弱点を突ける</span>' + tags;
    if (B.statusOn && a.exploit && foes.some(function (e) { return e.st && e.st[a.exploit[0]] > 0; })) tags = '<span class="badge b-hit">今が狙い目</span>' + tags;
    if (a.brave) tags += '<span class="badge b-brk">ブレイク可</span>';
    if (a.all) tags += '<span class="badge b-form">全体</span>';
    if (a.hits) tags += '<span class="badge b-form">' + a.hits + '連撃</span>';
    var who = st.actor, ph = who ? SR.attackPhen(who, a) : a.phen, pc = who && who.id === 'S' && SR.phenList(ph).indexOf('貫通') >= 0;
    if (ph && a.kind === 'attack') { var ms = foes.map(function (e) { return SR.affMul(e, ph, pc); }), am = ms.length ? Math.max.apply(null, ms) : 1, an = ms.length ? Math.min.apply(null, ms) : 1; tags += '<span class="badge b-sys">' + SR.phenText(ph) + '</span>'; if (am > 1) tags = '<span class="badge b-hit">よく効く相手がいる</span>' + tags; else if (an < 1 && foes.length === 1) tags += '<span class="badge b-risk">効きにくい</span>'; if (foes.some(function (e) { return e.kPhen && SR.phenList(ph).some(function (p) { return e.kPhen[p]; }); })) tags = '<span class="badge b-hit">急所を突ける</span>' + tags; }
    if (a.form) tags += '<span class="badge b-form"><i class="sep sm"></i>' + SR.formNames[a.form] + '</span>';
    var wl = SR.weightLabel(a); if (wl !== '次の番ふつう') tags += '<span class="badge ' + (SR.weight(a) < 1 ? 'b-buff' : 'b-charge') + '">' + wl + '</span>';
    var stx = (B.statusOn && a.inflict ? '<span class="stinf" title="' + SR.statuses[a.inflict[0]].name + 'を付ける">' + SR.statusIcon(a.inflict[0]) + '</span>' : '') +
      (B.statusOn && a.exploit ? '<span class="stexp" title="' + SR.statuses[a.exploit[0]].name + 'の相手に威力×' + a.exploit[1] + '">' + SR.statusIcon(a.exploit[0]) + '</span>' : '');
    if (tags || stx || nm.length > 6) h += '<div class="sktags">' + SR.iconizeTags(tags) + stx + (nm.length > 6 ? costH : '') + '</div>';
    h += stLine(a);
    if (a.kind === 'attack') {
      var hits = a.hits || 1;
      h += '<div class="meter"><span>崩す力</span><div class="m"><i style="width:' + Math.min(100, a.kd * hits / 70 * 100) + '%;background:var(--k)"></i></div></div>' +
        '<div class="meter"><span>威力</span><div class="m"><i style="width:' + Math.min(100, a.hp * hits / 132 * 100) + '%;background:var(--pow)"></i></div></div>';
    }
    h += '<span class="d">' + SR.describe(a) + '</span></button>';
    return h;
  }
  function listHTML() {
    var u = st.actor, opts = B.options(u), h;
    if (st.list === 'item') {   // 2026-11-22 アイテム
      h = actorTabs() + '<div class="grp">持ち物（使うと番を1回使う・残りの数）</div><div class="list">' + opts.filter(function (o) { return o.skill.item; }).map(function (o) {
        return '<button class="sk t-item" data-nav data-act="skill" data-id="' + o.id + '" data-tip="' + o.id + '"' + (o.ok ? '' : ' disabled') + '><b>' + o.id + '</b><span class="c">残り' + (B.bag[o.id] || 0) + '</span><span class="d">' + SR.ITEMS[o.id].fx + '</span></button>';
      }).join('') + '</div>';
      return h + '<div class="row"><button class="btn" data-nav data-back data-act="toMenu">戻る</button></div>';
    }
    h = actorTabs() + '<div class="row" style="margin-top:0">' + (u.id === 'N' ? ['unique'].concat(opts.some(function (o) { return SR.isLink(o.id); }) ? ['link'] : []) : ['unique', 'common']).map(function (k) { return '<button class="btn' + (st.list === k ? ' sel' : '') + '" data-nav data-act="list" data-id="' + k + '">' + (k === 'unique' ? SR.uniqueName(u.id) : k === 'link' ? SR.LINK_NAME : SR.COMMON_NAME) + '</button>'; }).join('') + '</div>' + boostRow(u) +
      '<div class="row cattabs">' + [['all', '全部'], ['skillAtk', '攻撃'], ['skillDef', '守備'], ['skillSup', '回復・補助']].map(function (c) { return '<button class="btn' + ((st.cat || 'all') === c[0] ? ' sel' : '') + '" data-nav data-act="cat" data-id="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>';
    var rank = function (o) { return ['skillAtk', 'skillDef', 'skillSup'].indexOf(SR.category(o.id)); };
    var sk = opts.filter(function (o) { return SR.isSkill(o.id) && (!st.cat || st.cat === 'all' || SR.category(o.id) === st.cat); }).sort(function (a, b) { return rank(a) - rank(b); });
    var uni = sk.filter(function (o) { return !SR.isCommon(o.id) && !SR.isLink(o.id); }), com = sk.filter(function (o) { return SR.isCommon(o.id); }), lnk = sk.filter(function (o) { return SR.isLink(o.id); });
    if (st.list === 'link') { uni = []; com = []; } else lnk = [];
    if (lnk.length) h += '<div class="grp">' + SR.LINK_NAME + '</div><div class="list">' + lnk.map(skillButton).join('') + '</div>';
    if (st.list !== 'common' && uni.length) h += '<div class="grp">' + SR.uniqueName(u.id) + '</div><div class="list">' + uni.map(skillButton).join('') + '</div>';
    if (st.list !== 'unique' && com.length) h += '<div class="grp">' + SR.COMMON_NAME + '</div><div class="list">' + com.map(skillButton).join('') + '</div>';
    if (!(st.list === 'link' ? lnk : st.list === 'common' ? com : st.list === 'unique' ? uni : sk).length) h += '<div class="small">この種類の技はまだない。</div>';
    return h + '<div class="row"><button class="btn" data-nav data-back data-act="toMenu">戻る</button></div>';
  }
  function targetHTML() {
    var u = st.actor, a = SR.skills[st.skill], tk = B.targetKind(u, st.skill);
    var h = '<div class="tghead">' + (a.label || a.id) + '</div>' + (B.boostable(st.skill) ? boostRow(u) : '') + '<div class="who">';
    targetCands().forEach(function (v) {
      var extra = v.hero ? '' : (v.charge === 1 ? '・溜め中' : v.charge === 2 ? '・大技' : '') + (B.broken(v) ? '・ブレイク中' : '');
      h += '<button class="btn tgt" data-nav data-act="target" data-id="' + v.id + '"><span>' + v.name + '</span>' + (extra ? '<small>' + extra.replace(/^・/, '').replace(/・/g, ' ') + '</small>' : '') + '</button>';
    });
    return h + '</div><div class="row"><button class="btn" data-nav data-back data-act="toMenu">戻る</button></div>';
  }
  function roleTag(v) { return '<span class="role r' + (v.pos >= 3 ? 3 : v.pos) + '">' + (v.pos >= 3 ? '控え' : ROLE[v.pos]) + '</span>'; }
  function swapHTML() {
    var h, list;
    if (st.mode === 'swap1') { h = '<h3>交代・並べ替え：動かす人を選ぶ</h3>'; list = swapOutCands(); }
    else { h = '<h3>' + B.unit(st.swapOut).name + 'と入れ替える人を選ぶ</h3>'; list = swapInCands(); }
    h += '<div class="who">';
    list.forEach(function (v) {
      h += '<button class="btn" data-nav data-act="swapPick" data-id="' + v.id + '"><span>' + roleTag(v) + v.name + '</span><small>HP' + Math.round(v.hp) + '・ブレイクゲージ' + Math.round(v.k) + '</small></button>';
    });
    return h + '</div><div class="hint">味方の番に1回、どちらか：<b>控えとの交代</b>（いまの番の人を下げると、入った人がこの番に動く）／<b>前線同士の並べ替え</b>（前衛ほど狙われやすい）。ブレイク中の人は動かせない。</div>' +
      '<div class="row"><button class="btn" data-nav data-back data-act="toMenu">やめる</button></div>';
  }
  /* フィールドの戦いに負けたとき（試したこと以外は失わない決まり）：経験値も拾い物も無いので、「敗北」の一言だけを静かに出し、少しして次の札（もう一度・準備する・いったん離れる。src/ui/defeat.js）へ進む。前は「EXP +0」の札と次の札が2枚続いた（2026-12-09） */
  function softLoss() { return FIELD && !colo && SR.LOSE_RULE === 'rewind' && B && B.outcome && B.outcome !== 'win' && B.outcome !== 'calm'; }
  function resultHTML() {
    if (softLoss()) return '<button class="losscurtain" data-nav data-act="field" aria-label="敗北。つぎへ"><span>敗北</span></button>';
    var win = B.outcome === 'win', s = B.stat;
    if (B.bestNew === undefined) {
      B.bestNew = false;
      try { var best = JSON.parse(SRS.getItem('sr-battle-best-v1')) || {}, key = B.enc.name; if ((s.maxHit || 0) > (best[key] || 0)) { B.bestNew = !!best[key] || s.maxHit > 0; best[key] = Math.round(s.maxHit); SRS.setItem('sr-battle-best-v1', JSON.stringify(best)); } B.best = best[key] || 0; } catch (e) { B.best = 0; }
    }
    var mh = s.maxHit ? '<div class="maxhit">最大ダメージ <b>' + Math.round(s.maxHit).toLocaleString() + '</b>（' + s.maxHitBy + '）' + (B.bestNew ? '<span class="newbest">NEW RECORD</span>' : B.best ? '<span class="small">　自己ベスト ' + B.best.toLocaleString() + '</span>' : '') + '</div>' : '';
    var gr = B.grown ? '<div class="growres">' + B.grown.learned.map(function (l) { return '<div class="lrn">' + l + '</div>'; }).join('') + B.grown.lines.map(function (l) { return '<div>経験値　' + l + '</div>'; }).join('') + (B.grown.gold ? '<div>お金 +' + SR.moneyHTML(B.grown.gold) + '</div>' : '') + '</div>' : '';
    // 2026-11-22 サニー：結果は各キャラが並ぶ形。経験値のバーが伸び、覚えた技・Lvアップが「ぴろん」と出て消える。お金は数字が増え、素材・アイテムは跳ねて出る
    var memR = SR.fieldCtx && SR.fieldCtx.members, g = B.grown, ORD = ['N', 'V', 'F', 'S', 'L'].filter(function (w) { return !memR || !memR.length || w === 'N' || memR.indexOf(w) >= 0; });   // 結果の札も隊にいる人だけ（2026-12-01）
    var cards = g ? ORD.map(function (id) {
      var b = g.by[id] || {}, f = b.from || { lv: 1, cur: 0, next: 1 };
      var pct = f.next ? Math.min(100, f.cur / f.next * 100) : 100;
      return '<div class="rcard" data-rc="' + id + '" style="--tc:' + (SR.THEME[id] || '#f2d48a') + '"><div class="rpop"></div><img src="img/' + SR.img[id] + '_face.jpg?v=6" alt="">' +
        '<div class="rnm">' + SR.names[id] + '</div><div class="rlv">Lv <b>' + f.lv + '</b></div><div class="rbar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
        '<div class="rexp">EXP +' + (g.lx || 0) + '</div></div>';
    }).join('') : '';
    var chips = '';
    if (g) {
      Object.keys(g.matsGot || {}).forEach(function (k) { chips += '<span class="rchip mat"><i>' + k.charAt(0) + '</i>' + k + '×' + g.matsGot[k] + '</span>'; });
      Object.keys(g.used || {}).forEach(function (k) { chips += '<span class="rchip used"><i>' + k.charAt(0) + '</i>' + k + '×' + g.used[k] + '<small>使った</small></span>'; });
    }
    var money = g && g.goldTo !== g.goldFrom ? '<div class="rmoney"><span class="rml">お金</span><span class="rmv" data-from="' + g.goldFrom + '" data-to="' + g.goldTo + '">' + SR.moneyHTML(g.goldFrom) + '</span><span class="rmd">+' + SR.moneyText(g.goldTo - g.goldFrom) + '</span></div>' : '';
    var notes = g && g.notes.length ? '<div class="rnote">' + g.notes.join('　') + '</div>' : '';
    return '<div class="result rz2"><div class="rtop"><h2>' + (win ? '勝利' : '敗北') + '</h2>' + mh +
      '<div class="rst">' + [B.t + '手', s.breaks && 'ブレイク' + s.breaks + '回', B.tune.charge && s.stops && '大技を止めた' + s.stops + '回', s.chases && '追撃' + s.chases + '回', s.counters && '反撃' + s.counters + '回', s.swaps && '交代' + s.swaps + '回'].filter(Boolean).join('・') + '</div></div>'   /* 0回のものは出さない（2026-12-09） */ +
      (cards ? '<div class="rcards">' + cards + '</div>' : '') +
      (money || chips ? '<div class="rgain">' + money + (chips ? '<div class="rchips">' + chips + '</div>' : '') + '</div>' : '') + notes +
      (colo ? coloRow() : FIELD ? '<div class="row" style="justify-content:center"><button class="btn primary" data-nav data-act="field">フィールドへ戻る</button></div>'   // フィールドから開いた戦闘は「もう一度」を出さない（2026-11-22 作者「もう一度戦うはいらないよね」）
        : '<div class="row" style="justify-content:center"><button class="btn primary" data-nav data-act="again">もう一度</button>' +
      '<button class="btn" data-nav data-act="title">相手・構成を変える</button></div>') + '</div>';
  }
  // 2026-11-22 サニー：結果の演出。経験値バーが伸びる→Lvアップや覚えた技が「ぴろん」と出て消える。お金は数字が増える
  function animateResult() {
    var box = document.querySelector('#panel .result.rz2'), g = B && B.grown; if (!box || !g) return;
    var ORD = ['N', 'V', 'F', 'S', 'L'], pct = function (i) { return i.next ? Math.min(100, i.cur / i.next * 100) : 100; };
    function finalState() {
      ORD.forEach(function (id) { var c = box.querySelector('[data-rc="' + id + '"]'), t = g.by[id] && g.by[id].to; if (!c || !t) return; c.querySelector('.rbar i').style.width = pct(t).toFixed(1) + '%'; c.querySelector('.rlv b').textContent = t.lv; if (t.lv > g.by[id].from.lv) c.classList.add('up'); });
      var mv = box.querySelector('.rmv'); if (mv) mv.innerHTML = SR.moneyHTML(+mv.getAttribute('data-to'));
      box.classList.add('done');
    }
    if (B.resAnimStarted) { finalState(); return; }   // 描き直しのときは、演出せずに最後の形で
    B.resAnimStarted = true;
    function pop(card, text, cls) {
      var p = card.querySelector('.rpop'), d = document.createElement('div'); d.className = 'rp ' + (cls || ''); d.textContent = text; p.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1900);
    }
    function se(n) { try { SR.sound.se(n); } catch (e) {} }
    ORD.forEach(function (id, k) {
      var c = box.querySelector('[data-rc="' + id + '"]'), b = g.by[id]; if (!c || !b || !b.from || !b.to) return;
      var bar = c.querySelector('.rbar i'), lvb = c.querySelector('.rlv b'), lv = b.from.lv, t0 = 500 + k * 180, steps = [];
      for (var L = b.from.lv; L < b.to.lv; L++) steps.push({ w: 100, up: L + 1 });
      steps.push({ w: pct(b.to) });
      var t = t0;
      steps.forEach(function (st) {
        setTimeout(function () { bar.style.transition = 'width .55s cubic-bezier(.3,.7,.3,1)'; bar.style.width = st.w + '%'; }, t); t += 600;
        if (st.up) setTimeout(function () { lvb.textContent = st.up; c.classList.add('up'); pop(c, 'LEVEL UP!', 'lv'); se('boost'); bar.style.transition = 'none'; bar.style.width = '0%'; }, t), t += 250;
      });
      (b.learn || []).forEach(function (name, j) { setTimeout(function () { pop(c, '「' + name + '」を覚えた', 'lrn'); se('ok'); }, t + j * 700); });
    });
    var mv = box.querySelector('.rmv');
    if (mv) {
      var a = +mv.getAttribute('data-from'), z = +mv.getAttribute('data-to'), st0 = 0;
      setTimeout(function () {
        mv.classList.add('count'); var t1 = performance.now();
        (function step(now) { var q = Math.min(1, (now - t1) / 900); mv.innerHTML = SR.moneyHTML(Math.round(a + (z - a) * (1 - Math.pow(1 - q, 3)))); if (q < 1) requestAnimationFrame(step); else { mv.classList.remove('count'); se('tick'); } })(t1);
      }, 700);
    }
  }
  function coloRow() {   // コロシアムの結果：次の戦いへ／終わり
    var CC = SR.COLO[colo.key], tot = CC.endless ? '' : '／' + CC.rounds.length;
    var head = '<div class="colohead">コロシアム「' + CC.name + '」　' + colo.wins + '勝' + tot + (colo.done ? '　終わり' : '') + '　<span class="small">記録 ' + SR.coloBest.get(colo.key) + '勝</span></div>';
    if (colo.done) return head + '<div class="row" style="justify-content:center"><button class="btn primary" data-nav data-act="title">出撃画面へ戻る</button></div>';
    return head + '<div class="row" style="justify-content:center"><button class="btn primary" data-nav data-act="coloNext">次の戦いへ（' + (colo.round + 1) + '戦目）</button>' +
      '<button class="btn" data-nav data-act="title">ここでやめる</button></div>';
  }

  // ================= 操作 =================
  function openMenu(u) { if (!u) return; st.actor = u; st.mode = 'menu'; st.list = null; st.skill = null; st.boost = cmds[u.id] ? cmds[u.id].boost || 0 : 0; draw(); }
  function boostFor(id) { return B.boostable(id) ? Math.min(st.boost || 0, st.actor.bp) : 0; }
  function nextActor() { run(); }
  function chooseSkill(id) {
    var u = st.actor, tk = B.targetKind(u, id);
    if (tk === 'none') { cmds[u.id] = { skill: id, target: SR.skills[id].kind === 'aim' ? u.id : null, boost: boostFor(id) }; return nextActor(); }
    st.skill = id;
    var c = targetCands();
    if (c.length === 1) return chooseTarget(c[0].id);
    st.mode = 'target'; draw();
  }
  function chooseTarget(id) { cmds[st.actor.id] = { skill: st.skill, target: id, boost: boostFor(st.skill) }; nextActor(); }
  function doSwap(id2) {
    if (!B.swap(st.swapOut, id2)) { st.mode = 'idle'; return draw(); }
    var sw = B.swapped, out = B.unit(sw.out), inn = B.unit(sw.inn);
    if (sw.front) logLine(out.name + 'が' + ROLE[out.pos] + '、' + inn.name + 'が' + ROLE[inn.pos] + 'に並べ替え', 's');
    else logLine(out.name + 'が下がり、' + inn.name + 'が' + ROLE[inn.pos] + 'に入る' + (B.cur === inn ? '（この番は' + inn.name + 'が動く）' : ''), 's');
    openMenu(B.cur);
  }
  function unswap() {
    var sw = B.swapped, out = B.unit(sw.out);
    B.unswap();
    logLine(sw.front ? '並べ替えを取り消した' : '交代を取り消した（' + out.name + 'が戻る）', 's');
    openMenu(B.cur);
  }
  // 交代で支援の対象が変わり、ブレイクゲージが足りなくなったコマンドを外す
  function checkCosts() {
    Object.keys(cmds).forEach(function (id) {
      var u = B.unit(id);
      if (!B.available(u, cmds[id].skill)) { delete cmds[id]; logLine(u.name + 'のコマンドはMPが足りなくなったので外した', 's'); }
    });
  }
  function setAuto(u) {
    var sw = B.smartSwap(u);
    if (sw && B.swap(u.id, sw.id)) { logLine(u.name + 'が下がり、' + sw.name + 'が' + ROLE[sw.pos] + 'に入る（おまかせ）', 's'); u = B.cur; }
    var r = B.autoPick(u); cmds[u.id] = { skill: r.skill, target: r.target ? r.target.id : null, boost: r.boost || 0 };
  }
  function cycleActor(dir) {
    var list = B.actors(); if (!list.length) return;
    var i = list.indexOf(st.actor);
    i = i < 0 ? 0 : (i + dir + list.length) % list.length;
    openMenu(list[i]);
  }
  function startSwap() { if (B.swapped) return unswap(); if (!st.actor) return; st.swapOut = st.actor.id; if (!swapInCands().length) return; st.mode = 'swap2'; draw(); }

  $('panel').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-act]'); if (!b || b.disabled) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
    if (st.mode === 'menu' && performance.now() - menuAt < MENU_WAIT) return;
    if (st.mode === 'result' && B && B.outcome === 'win' && performance.now() - (B.resAt || 0) < RES_WAIT) return;   // 出たばかりの勝利の画面は、まだ閉じない（779-764）
    SR.sound.se(b.hasAttribute('data-back') || act === 'unswap' ? 'back' : act === 'swapPick' && st.mode === 'swap2' ? 'swap' : 'ok');
    if (act === 'actor') openMenu(B.unit(id));
    else if (act === 'skill') chooseSkill(id);
    else if (act === 'list') { st.list = id; st.mode = 'list'; draw(); }
    else if (act === 'target') chooseTarget(id);
    else if (act === 'boost') { st.boost = +id; draw(); }
    else if (act === 'toMenu') { if (st.mode === 'target' && st.list) st.mode = 'list'; else { st.mode = 'menu'; st.list = null; } draw(); }   // ねらいを選ぶ所からは、まず技の一覧へ一段だけもどる（779-769）
    else if (act === 'cat') { st.cat = id; draw(); }
    else if (act === 'toIdle') { st.mode = 'idle'; st.actor = null; draw(); }
    else if (act === 'auto') { setAuto(st.actor); nextActor(); }
    else if (act === 'autoOn') { st.auto = true; setAuto(st.actor); run(); }
    else if (act === 'autoOff') { st.auto = false; draw(); }
    else if (act === 'swap') startSwap();
    else if (act === 'unswap') unswap();
    else if (act === 'swapPick') onUnitClick(id);
    else if (act === 'go') run();
    else if (act === 'fast') speed = 0.25;
    else if (act === 'again') { SR.sound.fadeJingle(500); start(); }
    else if (act === 'field') { try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} }   // フィールドへ戻る（親が戻る演出をして閉じる）
    else if (act === 'coloNext') start();   // コロシアム：次の戦い
    else if (act === 'title') location.reload();
  });

  // ================= 実行と再生 =================
  var speed = 1;
  function run() {
    var u = B.cur; if (!u) return;
    var c = cmds[u.id] || { skill: B.available(u, 'basic') ? 'basic' : 'defend', target: null };
    playOrder = B.previewOrder(8); playOrderT = B.t;
    var sa0 = SR.skills[c.skill]; playCut = u.hero && sa0 && (sa0.kind === 'attack' || c.skill === 'basic') ? u.id : null;
    var start = B.events.length;
    TUT.acted(u, c);
    B.act(c);
    play(B.events.slice(start), newTurn);
  }
  // 出来事を順に見せて、終わったら done
  function play(evs, done) {
    st.mode = 'play'; st.actor = null; playActor = null; draw();
    if (B.fxBest === undefined) { try { B.fxBest = (JSON.parse(SRS.getItem('sr-battle-best-v1')) || {})[B.enc.name] || 0; } catch (e) { B.fxBest = 0; } B.fxTop = B.fxBest; }
    playMood = B.enemies.some(function (e) { return e.hp > 0 && e.charge === 2 && !B.broken(e); }) ? 2 : 0;
    var i = 0;
    var banner = $('banner');
    fxs = { aura: null, big: false, sum: 0, n: 0 };
    (function step() {
      if (i >= evs.length) playCut = null;
      if (i >= evs.length) { banner.classList.add('hidden'); playMood = null; if (B.outcome) finishTurn(); else done(); return; }
      var ev = evs[i++], f = ev.fx || {};
      // 2026-11-22 サニー：上の帯の文字を少なく・色分け。ダメージや回復だけの行は数字で見えるので帯に出さない（ログには残す）
      var onlyNum = !f.actor && (f.dmg !== undefined || f.heal || f.mheal || f.kheal) && !f.broke && !f.down && !f.stop && !f.big && !f.charge;
      if (!onlyNum) { banner.innerHTML = bannerHTML(ev); banner.classList.remove('hidden'); }
      logLine(ev.text, ev.fx && ev.fx.enemy ? 'e' : ev.fx && ev.fx.broke ? 'b' : '');
      if (f.actor) { var ua = B.unit(f.actor), sa = f.skill && SR.skills[f.skill]; playCut = ua && ua.hero && sa && (sa.kind === 'attack' || f.skill === 'basic') ? f.actor : null; }
      if (f.actor) { playActor = f.actor; fxs.aura = f.boost ? { id: f.actor, n: Math.min(2, f.boost) } : null; fxs.big = !!f.big; fxs.sum = 0; fxs.n = 0; SR.fx.resetSlot(); }
      if (f.actor && bigDone) { playMood = 0; bigDone = false; }
      if (f.charge) playMood = 1; else if (f.big) { playMood = 2; bigDone = true; } else if (f.stop) playMood = 0;
      renderField(ev.snap);
      drawCutin();
      if (fxs.aura) { var ae = $('u-' + fxs.aura.id); if (ae) ae.classList.add('aura' + fxs.aura.n); }
      // この行動で、このあともう敵に当たらないなら合計を出す
      var last = true;
      for (var j = i; j < evs.length; j++) { var g = evs[j].fx; if (!g) continue; if (g.actor) break; if (g.dmg !== undefined && !g.statusTick && !B.unit(g.target).hero) { last = false; break; } }
      var extra = fx(ev, last); battleSay(ev);
      setTimeout(step, Math.max(ev.dur * speed, extra || 0));
    })();
  }
  var fxs = { aura: null, big: false, sum: 0, n: 0 }, playMood = null, bigDone = false;
  /* 戦いの一言（SR.BATTLE_SAY）：だれの一言を、いつ言うか。町の星獣の戦いと、ライオンが教えている間は言わない */
  function battleSay(ev) {
    var f = ev.fx || {}, tg = f.target && B.unit(f.target), who = null, why = null;
    if (!tg || pick.enc === 'ch1beast' || document.querySelector('#tutBox.on')) return;
    if (f.broke) { why = 'brk'; if (!tg.hero) who = playActor; else if (pick.enc === 'ch1man') who = 'man'; }
    else if (tg.hero && f.dmg !== undefined) { var v = val(tg, ev.snap); if (v.hp > 0 && v.hp / v.maxHp <= .3) { who = tg.id; why = 'low'; } }
    var L = who && SR.BATTLE_SAY[who] && SR.BATTLE_SAY[who][why]; if (!L) return;
    B.said = B.said || {}; if (B.said[who + why]) return; B.said[who + why] = 1;
    var n = B.unit('N'); if (who === 'V' && !(n && n.hp > 0)) L = L.filter(function (t) { return t.indexOf('ナハト') < 0; });
    var at = $('u-' + (who === 'man' ? B.enemies[0].id : who)); if (!at) return;
    var r = at.getBoundingClientRect(), el = $('bsay') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bsay' }));
    el.textContent = L[Math.floor(Math.random() * L.length)]; el.className = ''; void el.offsetWidth; el.className = 'on';
    var w = el.offsetWidth / 2 + 8; el.style.left = Math.max(w, Math.min(innerWidth - w, r.left + r.width / 2)) + 'px'; el.style.top = Math.max(el.offsetHeight + 60, who === 'man' ? r.top + r.height * .25 : r.top - 10) + 'px';
  }
  var playCut = null;   // 攻撃のあいだだけ、カットインを出したままにする
  var SIGNATURE = { '業火': 1, '灰燼': 1, '星落とし': 1, '決死の一閃': 1, '捨て身斬り': 1 };
  // 演出。長く見せたいときは、その長さ（ミリ秒）を返す
  function fx(ev, last) {
    var f = ev.fx; if (!f) return 0;
    var snd = SR.sound.se, F = SR.fx, hold = 0;
    var allDown = B.enemies.every(function (e) { return val(e, ev.snap).hp <= 0; });
    if (f.actor) {
      var ael = $('u-' + f.actor);
      if (SR.stage3d && SR.stage3d.cast && !f.charge) SR.stage3d.cast(f.actor, SR.THEME[f.actor]);
      if (f.charge) F.charge(ael);
      else if (f.big) { F.big(B.unit(f.actor).name); hold = 1100; }
      else if (f.skill && SIGNATURE[f.skill]) { F.skill(f.skill, B.unit(f.actor).name, $('enemyArea')); hold = 1150; }
      if (f.big || (f.skill && SIGNATURE[f.skill])) SR.sound.duck(900);   // 大技の前は曲を少し引く（2026-12-31 改善案A20）
      if (f.boost) F.boost(ael, Math.min(2, f.boost));
      if (f.swap || (ev.text.indexOf('飛び出した') >= 0)) F.rush(ael);
    }
    if (f.charge) snd('charge');
    else if (f.big) snd('big');
    else if (f.support) snd('support');
    if (f.stop) { snd('stop'); F.stop($('u-' + f.target)); hold = 1000; }
    else if (f.broke) snd('brk');
    else if (f.down) snd('down');
    else if (f.dmg !== undefined) snd(B.unit(f.target).hero ? 'hurt' : 'hit');
    else if (f.heal || f.kheal) snd('heal');
    if (f.actor) { var a = $('u-' + f.actor); if (a) { a.classList.add('acting'); if (f.boost) popup(a, 'ブースト' + f.boost + '！', 'boost'); } }
    if (f.boost) snd('boost');
    if (!f.target) return hold;
    var el = $('u-' + f.target); if (!el) return hold;
    var hero = B.unit(f.target).hero;
    if (f.dmg !== undefined) {
      el.classList.add('shake'); if (SR.stage3d && SR.stage3d.hit) SR.stage3d.hit(f.target, f.broke || (f.down && !hero) ? 3 : f.dmg >= 700 || (hero && fxs.big) ? 2 : 1, SR.THEME[f.by || f.actor], f.phen);
      if (!hero && !f.statusTick) F.slash(el, f.dmg >= 700 || f.broke, SR.THEME[f.by || f.actor]);
      var best = !hero && !f.statusTick && B.fxBest > 0 && f.dmg > B.fxTop;
      if (!hero && f.dmg > B.fxTop) B.fxTop = f.dmg;
      F.num(el, f.dmg, { hurt: hero, big: hero && fxs.big, best: best });
      if (f.kdmg > 0) popup(el, 'ブレイクゲージ-' + f.kdmg, 'kd');
      if (!hero && !f.statusTick) {
        fxs.sum += f.dmg; fxs.n++;
        if (last && fxs.n >= 2) { var sm = fxs.sum, sn = fxs.n; setTimeout(function () { F.total($('enemyArea'), sm, sn); }, 260); hold = Math.max(hold, 900); fxs.sum = 0; fxs.n = 0; }
        if (allDown) hold = Math.max(hold, 900);   // とどめの一撃はゆっくり見せる
      }
    }
    if (f.heal) { popup(el, '+' + f.heal, 'heal'); if (!f.revive && F.healGlow) F.healGlow(el); }
    if (f.kheal) popup(el, 'ブレイクゲージ+' + f.kheal, 'heal');
    if (f.mheal) popup(el, 'MP+' + f.mheal, 'mp');
    if (f.maxCut) popup(el, '最大HP-' + f.maxCut, 'kd');
    if (f.seizu === 'heat' && F.seizuOpen) { F.seizuOpen(el); hold = Math.max(hold, 900); }
    if (f.revive) { F.revive(el); hold = Math.max(hold, 1000); }
    var fin = f.down && !hero && allDown, hit = !hero && (f.broke || fin);   // 敵のブレイクととどめは、一瞬止めてから見せる（2026-12-31）
    var show = function () {
      if (f.broke) F.breakHit(el, hero);
      if (f.down) { F.down(el, hero); if (fin) F.finale(el); }
    };
    if (f.broke) hold = Math.max(hold, hero ? 800 : 1150);
    if (f.down) hold = fin ? 1800 : Math.max(hold, 800);
    if (hit) hold += F.impact(show); else show();
    if (f.status) { var sp = document.createElement('div'); sp.className = 'pop stpop'; sp.innerHTML = SR.statusIcon(f.status) + SR.statuses[f.status].name; el.appendChild(sp); }
    if (f.miss) popup(el, 'ミス', 'kd');
    return hold;
  }
  // 上の帯：「だれ：技 → 相手」を色分け（味方はその人の色・敵は赤・そのほかの知らせは金）
  function bannerHTML(ev) {
    var f = ev.fx || {}, t = String(ev.text || '').replace(/（[^（）]{7,}）/g, '').trim(), esc =function (s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var u = f.actor && B.unit(f.actor), m = t.match(/^([^：]+)：(.+?)(?: → (.+))?$/);
    if (u && m) {
      var col = u.hero ? (SR.THEME[u.id] || '#f2d48a') : '#ff8a7a';
      return '<span class="bn-who" style="color:' + col + '">' + esc(m[1]) + '</span><span class="bn-sk' + (u.hero ? '' : ' foe') + '">' + esc(m[2]) + '</span>' + (m[3] ? '<span class="bn-to"><i class="sep"></i>' + esc(m[3]) + '</span>' : '');
    }
    var cls = f.broke ? 'brk' : f.stop ? 'stop' : f.big || f.charge ? 'foe' : f.down ? 'down' : 'info';
    return '<span class="bn-msg ' + cls + '">' + esc(t).replace(/ ?→ ?/g, '<i class="sep"></i>') + '</span>';   // →は描いた区切りに
  }
  function popup(el, text, cls) {
    var s = document.createElement('div'); s.className = 'pop ' + cls; s.textContent = text;
    if (cls === 'kd') s.innerHTML = '<i>BREAK</i>' + String(text).replace(/^ブレイクゲージ/, '');   // ブレイクゲージのダメージ：水色・別の字体
    if (cls === 'heal' || cls === 'mp') {   // 2026-11-22 サニー：回復は、やわらかく光って、ふわっと上がる。小さな光の粒つき
      var mm = String(text).match(/^(.*?)(\+\s*[\d,]+)$/), lab = mm ? mm[1] : '', num = mm ? mm[2].replace(/\s/g, '') : text;
      if (lab === 'ブレイクゲージ') lab = 'BREAK';
      s.innerHTML = (lab ? '<i>' + lab + '</i>' : '') + '<b>' + num + '</b>' + '<u></u><u></u><u></u><u></u><u></u>';
    }
    var bt = $('battle');
    if (bt && bt.classList.contains('hd')) {   // 2026-11-22：カットインや帯に隠れないよう、いちばん手前の層に（その人の上に重ねた枠の中）
      var L = document.getElementById('fxLayer'); if (!L) { L = document.createElement('div'); L.id = 'fxLayer'; }
      if (L.parentNode !== bt) bt.appendChild(L);
      var r = el.getBoundingClientRect(), b = bt.getBoundingClientRect(), w = document.createElement('div');
      w.style.cssText = 'position:absolute;left:' + (r.left - b.left) + 'px;top:' + (r.top - b.top) + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
      w.appendChild(s); L.appendChild(w); setTimeout(function () { if (w.parentNode) w.parentNode.removeChild(w); }, 2000);
      return;
    }
    el.appendChild(s);
  }
  var RES_WAIT = 1200;   // 戦いの動きは決定の連打で早送りするので、その手のまま、勝利の画面（経験値・お金）が見えないうちに閉じていた。出てから1.2秒は決定を受けず、ボタンも薄く見せる（779-764。battle/index.html の resWait と同じ長さ）
  function finishTurn() {
    playOrder = null; playActor = null; st.auto = false;
    if (B.outcome === 'calm') { st.mode = 'result'; SR.sound.fadeBgm(900); if (FIELD) { try { parent.postMessage({ type: 'sr-battle-result', outcome: 'win' }, location.origin); } catch (e) {} setTimeout(function () { try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} }, 1400); } return; } /* 落ち着いて終わる物語の戦い：結果画面・経験値なしでそのまま物語へ（第1章 v07 町の星獣 2026-12-06） */
    if (B.outcome) {
      if (FIELD) try { parent.postMessage({ type: 'sr-battle-result', outcome: B.outcome }, location.origin); } catch (e) {}   // フィールドから開いたとき：勝ち負けを知らせる
      SR.sound.fadeBgm(900); SR.sound.se(B.outcome === 'win' ? 'win' : 'lose'); st.mode = 'result'; B.resAt = performance.now(); logLine(B.outcome === 'win' ? '勝利！' : '全員倒れてしまった…', 't');
      if (!B.grown) {   // 経験値・重点・お金（勝ちは全部、負けは半分）
        var rewind = FIELD && SR.LOSE_RULE === 'rewind' && B.outcome !== 'win';   // 負けたら、試したこと（弱点の記録）以外は持ち帰らない・失わない（2026-12-01 試し）
        var memG = SR.fieldCtx && SR.fieldCtx.members, inParty = function (w) { return !memG || !memG.length || w === 'N' || memG.indexOf(w) >= 0; };   // 経験値は隊にいる人だけ（加入前の仲間に入っていた。2026-12-01）
        var G = SR.growth, GC = SR.growthCfg, mult = B.outcome === 'win' ? 1 : (rewind ? 0 : GC.loseMul), big = B.isBoss || B.enemies.some(function (e) { return e.type === 'twin'; });
        var before = {}, res = { lines: [], learned: [], gold: 0, by: {}, goldFrom: G.gold(), notes: [] };   // by：キャラごとの結果（結果画面の演出用）
        ['N', 'V', 'F', 'S', 'L'].forEach(function (w) { res.by[w] = { learn: [] }; });
        ['V', 'F', 'S', 'L'].forEach(function (w) { before[w] = SR.ctree.filter(function (n) { return G.has(w, n.id); }).map(function (n) { return n.id; }); });
        ['V', 'F', 'S', 'L'].forEach(function (w) {
          if (!inParty(w) || rewind) return;
          var lg = Object.assign({}, B.expLog[w] || {}), f = G.focus(w), parts = [];
          lg[f] = (lg[f] || 0) + (big ? GC.focusBoss : GC.focusNormal);
          Object.keys(lg).forEach(function (s) { var got = G.addExp(w, s, Math.round(lg[s] * mult)); if (got > 0) parts.push(s + '+' + got + (s === f ? '（重点）' : '')); });
          if (parts.length) res.lines.push(SR.names[w] + '：' + parts.join('　'));
          SR.ctree.forEach(function (n) { if (G.has(w, n.id) && before[w].indexOf(n.id) < 0) { res.learned.push(SR.names[w] + 'は「' + SR.skillName(n.id) + '」を覚えた！'); res.by[w].learn.push(SR.skillName(n.id)); } });
        });
        if (B.outcome === 'win') { res.gold = big ? GC.goldBoss : GC.goldNormal; G.addGold(res.gold); }
        if (colo) {   // 2026-11-22 コロシアム：勝てば次の戦いへ（HP・MP・アイテムの残りを引きつぐ）。負けるかコースを終えたら賞金
          var CC = SR.COLO[colo.key];
          if (B.outcome === 'win') {
            colo.wins++; colo.round++;
            colo.carry = {}; B.heroes.forEach(function (u) { colo.carry[u.id] = { hp: Math.max(0, u.hp) / u.maxHp, mp: u.mp, down: u.hp <= 0 }; });
            colo.bag = Object.assign({}, B.bag);
            if (!CC.endless && colo.round >= CC.rounds.length) colo.done = true;
          } else colo.done = true;
          if (colo.done) {
            var prize = CC.endless ? colo.wins * CC.rewardPer : (colo.wins >= CC.rounds.length ? CC.reward : 0);
            if (prize) { G.addGold(prize); res.learned.push('コロシアムの賞金 ' + SR.moneyText(prize)); res.prize = prize; }
            if (SR.coloBest.put(colo.key, colo.wins)) { res.learned.push('コロシアム「' + CC.name + '」の記録を更新！ ' + colo.wins + '勝'); res.notes.push('記録更新！ ' + colo.wins + '勝'); }
          }
        } else if (SR.party) {   // 2026-11-22 連戦：勝ったら今のHP・MPを次へ引きつぐ。負けたら町に戻って全回復
          if (B.outcome === 'win') { SR.party.keep(B.heroes); if (!FIELD) res.learned.push('HP・MPは次の通常戦へ引きつぐ（出撃画面の「休む」で全回復）');   /* フィールドには出撃画面が無いので、その案内は出さない（2026-12-01） */ if (!FIELD) res.notes.push('HP・MPは次の通常戦へ引きつぐ'); /* フィールドの勝利の画面では、しくみの説明を出さない（2026-12-09 自動改善） */ }
          else if (rewind) { res.learned.push('戦う前にもどった（使った持ち物は戻り、HP・MP も戦う前のまま。経験値はなし。見つけた弱点は覚えている）'); res.notes.push('戦う前にもどった'); }   // HP・MP は前の引きつぎのまま（全回復しない）
          else { SR.party.rest(); res.learned.push('町に戻って休んだ（全回復）'); res.notes.push('町に戻って休んだ（全回復）'); }
        }
        if (SR.bag) {   // 2026-11-22 使ったアイテムを持ち物から減らす。勝ったら素材を拾う
          res.used = {}; var usedI = rewind ? [] : Object.keys(B.bagStart || {}).map(function (k) { var n = (B.bagStart[k] || 0) - (B.bag[k] || 0); if (n > 0) { SR.bag.add(k, -n); res.used[k] = n; } return n > 0 ? k + '×' + n : ''; }).filter(Boolean);
          if (usedI.length) res.learned.push('使った持ち物：' + usedI.join('・'));
          if (B.outcome === 'win') {
            var rg = big ? SR.matDrop.boss : SR.matDrop.normal, cnt = rg[0] + Math.floor(Math.random() * (rg[1] - rg[0] + 1)), MK = Object.keys(SR.MATERIALS), got = {};
            for (var mi = 0; mi < cnt; mi++) { var mk = MK[Math.floor(Math.random() * MK.length)]; got[mk] = (got[mk] || 0) + 1; SR.bag.addMat(mk, 1); }
            res.mats = Object.keys(got).map(function (k) { return k + '×' + got[k]; }); res.matsGot = got;
            res.learned.push('素材を拾った：' + res.mats.join('・'));
          }
        }
        if (SR.level) {   // レベルの経験値（全員・控えも）
          var lx = Math.round((big ? SR.lvExp.boss : SR.lvExp.normal) * (B.outcome === 'win' ? 1 : (rewind ? 0 : SR.lvExp.loseMul)));
          res.lines.unshift('レベル経験値　全員+' + lx);
          res.lx = lx;
          ['N', 'V', 'F', 'S', 'L'].filter(inParty).forEach(function (w) { var b0 = SR.level.info(w); res.by[w].from = b0; if (lx && SR.level.add(w, lx)) res.learned.unshift(SR.names[w] + 'は Lv' + SR.level.lv(w) + ' になった！'); res.by[w].to = SR.level.info(w); });
        }
        res.goldTo = G.gold(); B.grown = res;
        res.lines.forEach(function (l) { logLine('経験値　' + l, 's'); });
        res.learned.forEach(function (l) { logLine(l, 's'); });
        if (res.gold) logLine('お金+' + SR.moneyText(res.gold), 's');
      }
      draw(); if (softLoss()) { var lostB = B; setTimeout(function () { if (B === lostB && st.mode === 'result') try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} }, 2400); } return;
    }
    newTurn();
  }
  function snapshotAll() {
    return { heroes: B.heroes.map(function (u) { return Object.assign({}, u); }), enemies: B.enemies.map(function (e) { return Object.assign({}, e); }) };
  }

  // ================= 2026-11-21 HD-2D風の戦闘画面（ここで前の描き方を上書きする） =================
  // 3Dの舞台（stage3d.js）にキャラと敵の絵を立て、名札・行動順・カットイン・吹き出しを手前に重ねる。
  // 3Dが読み込めないときは、名札の中の絵がそのまま見える（has3d が付かない）。
  var stageKey = '';
  function stageReady() { return !!(SR.stage3d && SR.stage3d.setup); }
  SR.stage3dReady = function () { stageKey = ''; if (B && !$('battle').classList.contains('hidden')) draw(); };
  var lastPos = {};   // 名札の前の位置（作り直したときに、左上から飛んでこないように）
  function placeUnits() {
    if (!stageReady()) return;
    document.querySelectorAll('#battle .hdu').forEach(function (el) {
      var r = SR.stage3d.rect(el.id.slice(2)); if (!r) return;
      el.style.width = Math.max(10, r.w) + 'px'; el.style.height = Math.max(10, r.h) + 'px';
      el.style.left = Math.round(r.x - r.w / 2) + 'px'; el.style.top = Math.round(r.y) + 'px';   // transform は揺れなどの動きに使うので、位置は left/top
      lastPos[el.id] = [el.style.width, el.style.height, el.style.left, el.style.top];
    });
    // 札（名前・バー・状態）が下の味方の帯にかかるときは、帯の上まで持ち上げる
    var hud = $('partyHud'), res = $('reserveArea'), lim = Infinity;
    [hud, res].forEach(function (x) { if (x && x.offsetParent) { var rr = x.getBoundingClientRect(); if (rr.height) lim = Math.min(lim, rr.top - 6); } });
    /* 名札どうしが横に重なる時は、左右へ半分ずつよける（2026-12-31 改善案D3：スマホの横向きで「魔獣C」と「魔獣A」の字が重なって読めなかった） */
    var labs = [].slice.call(document.querySelectorAll('#battle .hdu.enemy:not(.down) .lab')); labs.forEach(function (l) { l.style.translate = ''; });
    var rs = labs.map(function (l) { var n = l.querySelector('.nm'), a = (n || l).getBoundingClientRect(), b = l.getBoundingClientRect(); return { l: l, x0: Math.min(a.left, b.left), x1: Math.max(a.right, b.right), y0: b.top, y1: b.bottom, dx: 0 }; }).sort(function (p, q) { return p.x0 + p.x1 - q.x0 - q.x1; });
    for (var it = 0; it < 3; it++) for (var i = 1; i < rs.length; i++) { var p = rs[i - 1], q = rs[i], o = p.x1 + p.dx + 4 - q.x0 - q.dx; if (o > 0 && p.y0 < q.y1 && q.y0 < p.y1) { p.dx -= o / 2; q.dx += o / 2; } }
    rs.forEach(function (r) { if (r.dx) r.l.style.translate = Math.round(Math.max(-70, Math.min(70, r.dx))) + 'px 0'; });
    document.querySelectorAll('#battle .hdu.enemy .lab').forEach(function (lab) {
      lab.style.marginTop = '';
      if (lim === Infinity) return;
      var over = lab.getBoundingClientRect().bottom - lim;
      if (over > 0) lab.style.marginTop = -Math.round(over) + 'px';
    });
  }
  function syncStage(snap) {
    if (!stageReady()) return;
    var bt = $('battle'); bt.classList.add('has3d');
    var front = B.heroes.filter(function (u) { return u.pos < 3; }).sort(function (a, b) { return a.pos - b.pos; });
    var key = B.enemies.map(function (e) { return e.id; }).join(',') + '|' + front.map(function (u) { return u.id + u.pos; }).join(',');
    if (key !== stageKey) {
      stageKey = key;
      SR.stage3d.setup(B.enemies.map(function (e) {
        var big = B.isBoss || e.type === 'twin', small = e.type === 'pup';
        return { id: e.id, img: 'img/enemies/' + e.img + '.png', pixel: true, h: (SR.ENEMY_H && SR.ENEMY_H[e.img]) || (big ? 3.2 : small ? 1.5 : 2.2) };
      }).concat(front.map(function (u) { return { id: u.id, hero: true, pos: u.pos, img: 'img/' + SR.img[u.id] + '_ready.webp?v=3', pixel: false, atlas: null, h: 2.45 }; })));   // 仲間は元の絵の構え（_ready）。前はドット絵のなびき（2026-12-06 サニー「戦闘中もドットじゃなくて元の絵でいい」「ナハトたちが武器構えの立ち絵じゃない」）
      SR.stage3d.onFrame(placeUnits);
      SR.stage3d.start();
    }
    var states = {}, can = pickableIds();
    B.enemies.concat(front).forEach(function (u) {
      var v = val(u, snap);
      states[u.id] = { down: v.hp <= 0, brk: v.brk, active: u === B.cur && st.mode !== 'play', target: st.mode === 'target' && can.indexOf(u.id) >= 0 };
    });
    SR.stage3d.sync(states);
    var cu = B.cur, sh = 'wide';
    if (st.mode === 'target') sh = 'target';
    else if (cu && cu.hero && ['menu', 'list', 'swap1', 'swap2'].indexOf(st.mode) >= 0) sh = 'party';
    else if (cu && st.mode === 'play') sh = cu.hero ? 'strike' : 'enemy';
    SR.stage3d.shot(sh, cu && cu.hero && st.mode !== 'play' ? cu.id : null);
    SR.stage3d.setCamMode(camMode);
  }

  function renderField(snap) {
    var tl = '<span class="turnx"><b>' + B.t + '</b><span>TURN</span></span>';
    if (!B.outcome) B.enemies.forEach(function (e) {
      if (e.hp <= 0) return;
      if (e.charge === 1) tl += '<span class="chip warn">' + e.name + '：溜め中</span>';
      if (e.charge === 2) tl += '<span class="chip warn hot">' + e.name + '：大技！</span>';
    });
    $('topline').innerHTML = tl;
    var can = pickableIds();
    var showOrder = !snap && ['idle', 'menu', 'list', 'target', 'swap1', 'swap2'].indexOf(st.mode) >= 0;
    var pvOn = st.mode === 'target' && st.skill && st.actor;
    var ord = showOrder ? ordFor(pvOn ? { skill: st.skill } : null, st.actor) : (st.mode === 'play' && playOrder ? playOrder : []);
    renderOrder(ord, pvOn ? st.actor : null);
    SR.fx.mood(B.enemies.some(function (e) { var v = val(e, snap); return v.brk && v.hp > 0; }),
      B.outcome ? 0 : playMood !== null ? playMood : B.enemies.reduce(function (m, e) { return e.hp > 0 && !B.broken(e) ? Math.max(m, e.charge || 0) : m; }, 0));
    var tgtSkill = st.mode === 'target' && st.actor && SR.skills[st.skill] && SR.skills[st.skill].kind === 'attack' ? st.skill : null;
    var ea = $('enemyArea'); ea.innerHTML = '';
    B.enemies.forEach(function (e) {
      var v = val(e, snap), d = document.createElement('div');
      d.className = 'unit enemy hdu' + (v.hp <= 0 ? ' down' : '') + (v.brk ? ' brk' : '') + (e.charge && !v.brk && v.hp > 0 ? ' charging' : '');
      var szh = B.seizu && B.seizu.on && B.seizu.heat > 0 && e === B.enemies[0] && v.hp > 0 && !v.brk; if (szh) d.className += ' szheat';   // 星図の綻び：ボスに金のひびが走る（755）
      d.id = 'u-' + e.id;
      var tags = '';
      if (v.brk) tags += '<span class="badge b-brk">ブレイク</span>';
      else if (szh) tags += '<span class="badge b-sz">綻び</span>';
      else if (v.hp > 0 && v.k <= 1) tags += '<span class="badge b-hit">あと一押し</span>';
      if (e.brkN) tags += '<span class="badge b-hit">崩れ' + e.brkN + '</span>';
      if (e.charge === 1 && !v.brk) tags += '<span class="badge b-charge">溜め</span>';
      if (e.charge === 2 && !v.brk) tags += '<span class="badge b-charge hot">大技</span>';
      if (st.mode === 'target') Object.keys(e.aff || {}).forEach(function (s) { var m = e.aff[s]; if (m !== 1) tags += '<span class="badge b-sys' + (m > 1 ? ' good' : '') + '">' + s + (m > 1 ? 'に弱い' : 'に強い') + '</span>'; });   // 相性は、相手を選ぶときだけ
      if (e.pressure > 0) tags += '<span class="badge b-buff">重圧</span>';
      if (e.openK > 0) tags += '<span class="badge b-hit">すき</span>';
      tags += weakTag(e);
      var sti = stIcons(v.st), est = '';
      if (tgtSkill && v.hp > 0) {
        var r = B.estimate(st.actor.id, tgtSkill, e.id);
        if (r) est = '<div class="est"><small class="ek">ゲージ</small>' + Math.round(r.kNow) + '<i class="sep sm"></i>' + Math.max(0, Math.round(r.kNow - (r.brk ? 0 : r.kd))) + (r.breaks ? ' <b>BREAK</b>' : '') + '　<small class="ek">HP</small>-' + Math.round(r.dmg).toLocaleString() + (r.kills ? ' <b>KO</b>' : '') + (r.aff > 1 ? ' ▲' : r.aff < 1 ? ' ▼' : '') + '</div>';
      }
      d.innerHTML = '<div class="spr">' + beastSVG(e) + '</div><div class="lab"><span class="nm">' + e.name + (e.lv ? '<em class="elv">Lv' + e.lv + '</em>' : '') + '</span>' + (sti ? '<div class="sts">' + sti + '</div>' : '') + bars(e, v) + '<div class="tgs">' + SR.iconizeTags(tags) + '</div>' + est + '</div>';
      var lp = lastPos[d.id]; if (lp) { d.style.width = lp[0]; d.style.height = lp[1]; d.style.left = lp[2]; d.style.top = lp[3]; }
      if (can.indexOf(e.id) >= 0) { d.classList.add('pickable'); d.onclick = function () { onUnitClick(e.id); }; }
      ea.appendChild(d);
    });
    var pa = $('partyArea'), ra = $('reserveArea');
    pa.innerHTML = ''; ra.innerHTML = '';
    var hud = '';
    B.heroes.slice().sort(function (a, b) { return a.pos - b.pos; }).forEach(function (u) {
      var v = val(u, snap), res = u.pos >= 3, d = document.createElement('div');
      d.id = 'u-' + u.id;
      var tags = '';
      if (u.id === 'N') tags += '<span class="badge b-form">' + SR.formNames[v.form] + '</span>';
      if (u.exposed > 0) tags += '<span class="badge b-charge">無防備</span>';
      if (u.exhausted) tags += '<span class="badge b-charge">燃え尽き</span>';
      if (v.brk) tags += '<span class="badge b-brk">ブレイク</span>';
      else if (v.hp > 0 && v.k <= 1) tags += '<span class="badge b-hit">あと一押し</span>';
      if (u.kProtect > 0) tags += '<span class="badge b-buff">気力防護</span>';
      if (u.protect > 0) tags += '<span class="badge b-buff">防護</span>';
      if (u.defend > 0) tags += '<span class="badge b-buff">防御</span>';
      tags += stIcons(v.st);
      if (res) {
        d.className = 'unit reserve' + (v.hp <= 0 ? ' down' : '');
        d.innerHTML = '<div class="pic"><img class="fc" src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></div><div><div class="nm">' + u.name + '</div>' + bars(u, v) + '</div>';
        ra.appendChild(d);
      } else {
        d.className = 'unit hero hdu' + (v.hp <= 0 ? ' down' : '') + (v.brk ? ' brk' : '');
        var lq = lastPos[d.id]; if (lq) { d.style.width = lq[0]; d.style.height = lq[1]; d.style.left = lq[2]; d.style.top = lq[3]; }
        d.innerHTML = '<div class="spr"><img class="st" src="img/' + SR.img[u.id] + '_ready.webp?v=3" alt=""></div><div class="lab"><span class="nm">' + u.name + '</span>' + '<div class="tgs">' + SR.iconizeTags(tags) + '</div></div>';
        pa.appendChild(d);
        hud += '<div class="hc' + (st.actor === u ? ' cur' : '') + (v.hp <= 0 ? ' down' : '') + (v.brk ? ' brk' : '') + '"><div class="hf"><img src="img/' + SR.img[u.id] + '_face.jpg?v=6" alt=""></div><div class="hb"><div class="hn"><span class="rl r' + u.pos + '">' + ROLE[u.pos].charAt(0) + '</span>' + u.name + '<span class="lvt">Lv' + (u.lv || 1) + '</span>' + (u.id === 'N' ? ' <span class="fm f-' + v.form + '">' + SR.formNames[v.form] + '</span>' : '') + '</div>' + hudBars(u, v) + '</div></div>';
      }
      if (can.indexOf(u.id) >= 0 && !(st.mode !== 'target' && st.mode.indexOf('swap') < 0 && st.actor === u)) { d.classList.add('pickable'); d.onclick = function () { onUnitClick(u.id); }; }
    });
    if ($('partyHud')) $('partyHud').innerHTML = hud;
    syncStage(snap);
    placeUnits();
    requestAnimationFrame(function () { document.querySelectorAll('#battle .ghost').forEach(function (g) { g.style.width = g.getAttribute('data-to') + '%'; }); placeUnits(); });
  }

  // 2026-11-22 サニー：順番がパッと変わらず、左へつめて動く。技を選びかけると「この技ならこうなる」順番へ動いて見せる
  var ordLastT = null, playOrderT = 0;
  function renderOrder(ord, pv) {
    var box = $('order');
    if (!ord.length) { box.classList.add('hidden'); return; }
    var wasHidden = box.classList.contains('hidden');
    box.classList.remove('hidden');
    var old = wasHidden ? [] : Array.prototype.slice.call(box.querySelectorAll('.otrack > .oc[data-u]')).map(function (el) { return { id: el.getAttribute('data-u'), x: el.getBoundingClientRect().left, el: el }; });
    var tNow = ord === playOrder ? playOrderT : B.t, adv = ordLastT === null ? 0 : Math.max(0, Math.min(old.length, tNow - ordLastT)); ordLastT = tNow;
    var gone = old.slice(0, adv); old = old.slice(adv);   // 動き終わった人は左へ抜ける
    var nNext = -1; if (pv) ord.some(function (o, i) { if (i > 0 && o.id === pv.id) { nNext = i; return true; } });
    box.classList.toggle('pv', !!pv);
    box.innerHTML = '<div class="otrack">' + ord.map(function (o, i) {
      var icon, tag = '', hot = false;
      if (o.kind === 'enemy') {
        icon = beastSVG(B.unit(o.id));
        if (o.label === '大技') { tag = '大技'; hot = true; } else if (o.label === '溜め') { tag = '溜め'; hot = true; }
      } else { icon = '<img class="rdy" src="img/' + SR.img[o.id] + '_ready.webp" alt="">'; tag = o.kind === 'support' ? '支援' : ''; }   // 2026-11-22 サニー：行動順は構えの絵（_ready）を使う
      if (o.label.indexOf('ブレイク明け') === 0 || o.label === '動けない') tag = '休み';
      if (i === nNext) tag = 'NEXT';
      return '<div class="oc o-' + o.kind + (i === 0 ? ' cur' : '') + (i === nNext ? ' pvn' : '') + '" data-u="' + o.id + '" style="opacity:' + Math.max(.4, 1 - i * .08).toFixed(2) + '" title="' + o.name + '：' + o.label + '"><div class="oi">' + icon + '</div>' + (tag ? '<span class="' + (hot ? 'hot' : '') + (tag === 'NEXT' ? ' nx' : '') + '"><em>' + tag + '</em></span>' : '') + '</div>';
    }).join('') + '</div>';
    if (!old.length && !gone.length) return;
    var used = {}, els = box.querySelectorAll('.otrack > .oc[data-u]'), dur = adv ? 460 : 280;
    Array.prototype.forEach.call(els, function (el) {
      if (!el.animate) return;
      var id = el.getAttribute('data-u'), from = null;
      for (var k = 0; k < old.length; k++) if (!used[k] && old[k].id === id) { used[k] = 1; from = old[k]; break; }
      var base = getComputedStyle(el).transform; base = base && base !== 'none' ? base : '';
      if (from) { var dx = from.x - el.getBoundingClientRect().left; if (Math.abs(dx) > 1) el.animate([{ transform: 'translateX(' + dx + 'px) ' + base }, { transform: base || 'none' }], { duration: dur, easing: 'cubic-bezier(.3,.7,.2,1)' }); }
      else el.animate([{ transform: 'translateX(70%) ' + base, opacity: 0 }, { transform: base || 'none', opacity: +el.style.opacity || 1 }], { duration: dur, delay: 80, easing: 'ease-out', fill: 'backwards' });
    });
    var tr = box.querySelector('.otrack'), tb = tr.getBoundingClientRect();
    gone.forEach(function (g) {   // 抜けた人：左へすべって消える
      var c = g.el.cloneNode(true), base = getComputedStyle(els[0] || tr).transform; base = base && base !== 'none' ? base : '';
      c.classList.add('ogone'); c.style.left = (g.x - tb.left) + 'px'; tr.appendChild(c);
      if (c.animate) c.animate([{ transform: base || 'none', opacity: 1 }, { transform: 'translateX(-100%) ' + base, opacity: 0 }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
      setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 420);
    });
  }
  // 技を1回押したとき（マウスは乗せたとき）、その技を使ったあとの順番を見せる
  function ordFor(plan, who) {   // 番の人の「次の番」までは見せる（最大11）
    var o = B.previewOrder(11, plan), k = -1;
    if (who) o.some(function (x, i) { if (i > 0 && x.id === who.id) { k = i; return true; } });
    return o.slice(0, Math.max(8, k + 1));
  }
  function previewSkill(id) {
    if (!B || !st.actor || ['menu', 'list'].indexOf(st.mode) < 0) return;
    renderOrder(ordFor(id ? { skill: id } : null, st.actor), id ? st.actor : null);
  }

  // 番のキャラのカットイン（大きな姿・名前の帯・バー）
  function drawCutin() {
    var c = $('cutin'), u = st.actor;
    if (!u && st.mode === 'play' && playCut) u = B.unit(playCut);
    var show = u && u.hero && ['menu', 'list', 'target', 'swap1', 'swap2', 'play'].indexOf(st.mode) >= 0;
    if (!show) { c.classList.add('hidden'); c.removeAttribute('data-who'); return; }
    var v = val(u), w = SR.weapons && SR.weapons[u.id], fav = SR.tree && SR.tree.start && SR.tree.start[u.id];
    var again = c.getAttribute('data-who') === u.id && !c.classList.contains('hidden');
    c.classList.remove('hidden'); c.setAttribute('data-who', u.id);
    // 2026-11-22：キャラの色・うしろの大きな名前・絵の上を走る光（出たときだけ）
    var csrc = SR.CUTIN[u.id] || 'img/' + SR.img[u.id] + '_stand.webp?v=5', ROMA = { N: 'NACHT', V: 'VOLT', F: 'FLARE', S: 'SERENA', L: 'LICHT' };
    c.style.setProperty('--tc', SR.THEME[u.id] || '#f2d48a'); c.classList.toggle('again', again);
    var html = '<div class="croma">' + (ROMA[u.id] || '') + '</div><img src="' + csrc + '" alt=""' + (again ? ' style="animation:none"' : '') + '>' +
      (again ? '' : '<div class="csweep" style="-webkit-mask-image:url(' + csrc + '),linear-gradient(180deg,#000 62%,transparent 80%);mask-image:url(' + csrc + '),linear-gradient(180deg,#000 62%,transparent 80%)"></div>') +
      '<div class="band"></div><div class="cname">' + u.name + '</div>' + (u.id === 'N' ? '<div class="cform f-' + val(u).form + '">' + SR.formNames[val(u).form] + '</div>' : '') +
      '';
    c.innerHTML = html;
  }

  // カメラ：場面ごとに動く／全体で固定（ためし用の切りかえ）
  var camMode = 'auto';
  try { if (SRS.getItem('sr_cam') === 'fixed') camMode = 'fixed'; } catch (e) {}
  (function () {
    var b = $('icoBtn'), o = $('icovl'); if (!b || !o) return;
    $('battle').appendChild(b); $('battle').appendChild(o);
    b.onclick = function (e) { e.stopPropagation(); buildIconHelp(o.querySelector('.iob')); o.classList.toggle('hidden'); SR.sound.se(o.classList.contains('hidden') ? 'back' : 'ok'); };
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('#icoClose')) { o.classList.add('hidden'); SR.sound.se('back'); } });
  })();
  (function () {
    var m = $('mnuBtn'); if (!m) return;
    $('battle').appendChild(m.parentNode);   // 帯や吹き出しより前に出す
    m.onclick = function (e) { e.stopPropagation(); m.parentNode.classList.toggle('open'); };
    document.addEventListener('click', function (e) { if (!m.parentNode.classList.contains('open') || m.parentNode.contains(e.target)) return; m.parentNode.classList.remove('open'); if (e.isTrusted) { e.stopPropagation(); e.preventDefault(); } }, true);   // 開いている時に外を押したら、閉じるだけ（下の命令まで出ていた。779-769）
  })();
  (function () {
    var b = $('camBtn'); if (!b) return;
    function lbl() { b.textContent = 'カメラ ' + (camMode === 'fixed' ? '固定' : '動く'); }
    lbl();
    b.onclick = function () { camMode = camMode === 'fixed' ? 'auto' : 'fixed'; try { SRS.setItem('sr_cam', camMode); } catch (e) {} lbl(); if (SR.stage3d) SR.stage3d.setCamMode(camMode); };
  })();

  /* 星図（2026-12-05 サニー）：ブーストの宝石の場所に、お題の印を星で並べる。灯ると金、全部そろうと「綻び」（あと何ターン） */
  function seizuRow() {
    var Z = B.seizu, N = SR.SEIZU.names, STAR = '<i class="sz-st" aria-hidden="true"><img class="off" src="img/fx/seizu_star_unlit.webp" alt=""><img class="on" src="img/fx/seizu_star_lit.webp" alt=""></i>';   // 星は美術室の絵（灯っていない灰青・灯った金。2026-12-05）
    if (Z.heat > 0) return '<div class="bst seizu heat" aria-label="綻び あと' + Z.heat + 'ターン"><span class="bt">星図</span><span class="be"><b>綻び</b> あと' + Z.heat + '</span></div>';
    var c = Z.chart || [], s = c.map(function (k, i) { return '<span class="rs' + (Z.lit[i] ? ' lit' : '') + (Z.last === i ? ' new' : '') + '" title="' + SR.SEIZU.tips[k] + '">' + STAR + '<small>' + N[k] + '</small></span>'; }).join('<i class="sz-ln"></i>');
    return '<div class="bst seizu' + (Z.pow ? ' pow' : '') + '" aria-label="星図 ' + c.map(function (k, i) { return N[k] + (Z.lit[i] ? '（灯った）' : ''); }).join('・') + '"><span class="bt">星図</span><span class="rstars">' + s + '</span></div>';
  }
  // ブースト：宝石をタップして力をこめる（こめた数だけ光る）
  function boostRow(u) {
    if (B.seizu && B.seizu.on) return seizuRow();
    if (!B.boostCfg) return '';
    var max = B.boostCfg.max, n = st.boost || 0, m = B.boostCfg.mult, g = '';
    for (var i = 1; i <= max; i++) {
      var stt = i <= n ? 'lit' : i <= u.bp ? 'full' : 'empty';
      g += '<button class="gem ' + stt + '" data-nav data-act="boost" data-id="' + (n >= i ? i - 1 : i) + '"' + (i > u.bp ? ' disabled' : '') + ' aria-label="ブースト' + i + '"><i></i></button>';
    }
    var eff = n ? '<b>×' + m[n] + '</b>' : '';
    return '<div class="bst lv' + n + '"><span class="bt">ブースト</span><span class="gems">' + g + '</span><span class="be">' + eff + '</span></div>';
  }

  // 交代：番の人だけが、控えと入れ替わるか、前線の中で場所を入れ替える
  function swapHTML() {
    var u = B.unit(st.swapOut), list = swapInCands();
    var h = '<div class="tghead">' + u.name + '（' + ROLE[u.pos] + '）と入れ替え</div><div class="who">';
    list.forEach(function (v) {
      h += '<button class="btn tgt swp" data-nav data-act="swapPick" data-id="' + v.id + '"><span>' + roleTag(v) + v.name + '</span></button>';
    });
    return h + '</div><div class="swnote">前衛ほど狙われやすい</div><div class="row"><button class="btn" data-nav data-back data-act="toMenu">やめる</button></div>';
  }

  // カメラ：画面の左側（ボタンや札のない所）をドラッグすると回る。ダブルタップで元にもどす
  (function () {
    var drag = null, lastTap = 0;
    var SKIP = 'button,.hdu,#panel,#partyHud,#reserveArea,#order,.sndbox,#icoBtn,#icovl,#tip,#banner,#topline,#intro,.bub';
    document.addEventListener('pointerdown', function (e) {
      var bt = $('battle'); if (!bt || bt.classList.contains('hidden') || !bt.classList.contains('hd') || !SR.stage3d || !SR.stage3d.drag) return;
      if (e.target.closest && e.target.closest(SKIP)) return;
      if (!bt.contains(e.target)) return;
      var r = bt.getBoundingClientRect(); if (e.clientX > r.left + r.width * .6) return;   // 左側だけ
      var now = Date.now(); if (now - lastTap < 320) { SR.stage3d.resetView(); lastTap = 0; return; } lastTap = now;
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
    }, true);
    document.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      SR.stage3d.drag(-dx * .006, dy * .004);
    }, true);
    function end(e) { if (drag && e.pointerId === drag.id) drag = null; }
    document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
  })();

  /* ---- 戦いの案内（2026-12-05 サニー「戦闘チュートリアルを作成してほしい」）----
     フィールドの物語の戦いだけ（?tut=first：森の初めての戦い／?tut=boss：男との戦い）。ライオンが吹き出しで話し、押すボタンを金の枠で光らせる。
     初めての戦い：攻撃 → 青いゲージ（ブレイクゲージ）の説明 → ヴォルトの導機術「解析」でブレイクしやすく → ナハトの刀剣術「崩し斬り」でブレイク。
     男との戦い：魔法が使える → 強い攻撃を受けたら魔法「小回復」。文は Claude の仮（シナリオ室に整えてもらう） */
  var TUT = (function () {
    var kind = FIELD ? FP.get('tut') : null, off = { on: false, draw: function () {}, acted: function () {}, fresh: function () { return false; } };
    if (kind !== 'first' && kind !== 'boss' && kind !== 'boss-short') return off;
    /* 文の印（2026-12-05 サニー「ライオンのテキストが単調だから見やすく」）：[[押す札・技]]＝金の札、{{ゲージ・HP}}＝青、<<ブレイク>>＝赤金の強め。\n で改行。文はシナリオ室の差分 v01（scenario/戦いの案内_文差分_v01） */
    var fmt = tutFmt, nm = tutNm;
    function hp70() { return B.heroes.some(function (h) { return h.pos < 3 && h.hp > 0 && h.hp < h.maxHp * 0.8; }); }   // 強い攻撃を受けて HP が8割を切ったら
    var S = kind === 'first' ? [
      { text: 'まずは [[攻撃]] を選んでみよう。', hl: '.bub[data-id="basic"]', ok: function (u, a) { return a && a.kind === 'attack'; } },
      { text: TUT_T.gauge, tap: true, pt: '.hdu.enemy .bar.k' },
      { who: 'V', text: TUT_T.analyze(), hl: '.bub[data-id="unique"], .sk[data-id="解析"]', ok: function (u, a) { return u.id === 'V' && a && a.owner === 'V'; } },
      { who: 'N', text: TUT_T.kuzushi(), hl: '.bub[data-id="unique"], .sk[data-id="崩し斬り"]', ok: function (u, a) { return u.id === 'N' && a && a.owner === 'N'; } },
      { wait: function () { return B.stat.breaks > 0; }, hint: 'あと少し！ [[攻撃]] や [[' + nm('崩し斬り') + ']] で、\n{{青いゲージ}}を0にしよう。', text: '<<ブレイク成功！>>\n敵が動けないうちに、大ダメージを狙おう。', tap: true }
    ] : [
      { who: 'V', text: TUT_T.magic, tap: true, pt: '.bub[data-id="common"]' },   // ヴォルトの番に、魔法の札をさして話す
      { who: 'V', wait: hp70, text: '{{HP}}が減ったね。\nヴォルトの魔法 [[' + nm('小回復') + ']] で回復しよう。', hl: '.bub[data-id="common"], .sk[data-id="小回復"]', ok: function (u, a) { return a && a.kind === 'heal'; } }
    ];
    if (kind === 'boss-short') S = S.slice(1);   // 戦い直し（2回目から）は短く：魔法の札の説明は省き、HP が減ったときの回復の一言だけ（2026-12-06 キュー763）
    var shownKey = '', shownAt = 0;   // 案内の文が変わった時。出てすぐの決定は受けない（読まないうちに「わかった」が押されないように。779-766）
    function fresh() { return !!box && box.classList.contains('on') && performance.now() - shownAt < 800; }
    var i = 0, box = null, dim = null, lock = null, follow = 0, tap = null;
    function cur() { return S[i]; }
    function show() { return st.mode === 'menu' || st.mode === 'list' || st.mode === 'target'; }
    /* 2026-12-05 サニー「チュートリアルはその選択以外できないように」「注目してほしいところ以外を暗くして、その隣にライオンが指さして説明」：
       ・暗幕（#tutDim）は注目する所だけ穴があく（大きな影で穴の外を暗くする）。注目する所が無い説明は全体を暗くする
       ・押せるのは注目する札と「わかった」だけ（ほかの札は disabled。キーボード・コントローラーも同じ）。狙いを選ぶ場面は、敵を選べるように閉じない
       ・ライオン（全身・たてがみが全部見える）と吹き出しを、注目する所のとなりに置き、矢印でさす */
    function rectOf(els) {
      var r = null; els.forEach(function (e) { var b = e.getBoundingClientRect(); if (!b.width) return; r = r ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; });
      return r;
    }
    var LION_POINT = { right: 'lion_point_right', left: 'lion_point_left', down: 'lion_point_down' };
    try { Object.keys(LION_POINT).forEach(function (k) { new Image().src = '../assets/ui/guide/' + LION_POINT[k] + '.webp?v=3'; }); } catch (e) {}   // 先に読んでおく
    function unlock() { if (lock) lock.forEach(function (e) { e.disabled = false; }); lock = null; }
    function place(r) {
      /* 注目する所が右なら、吹き出しはその左に入る幅まで（2026-12-06 自動改善：スマホ横で吹き出しが左に入りきらず、ライオンの矢印が技の札にかかっていた） */
      box.style.maxWidth = r && r.left > innerWidth * .55 ? Math.max(220, Math.round(r.left - 22)) + 'px' : '';
      var W = innerWidth, H = innerHeight, bw = box.offsetWidth, bh = box.offsetHeight, x, y, side;
      if (!r) { x = Math.max(12, W * .04); y = Math.max(H * .36, 150); side = 'none'; }
      else if (r.left > W * .55) { x = r.left - bw - 14; y = (r.top + r.bottom) / 2 - bh / 2; side = 'right'; }   // 注目する所が右 → 左にならんで右をさす
      else { x = r.right + 14; y = (r.top + r.bottom) / 2 - bh / 2; side = 'left'; if (x + bw > W - 8) { x = Math.max(8, (r.left + r.right) / 2 - bw / 2); y = r.top - bh - 26; side = 'down'; } }
      box.style.left = Math.round(Math.max(8, Math.min(W - bw - 8, x))) + 'px'; var bx = Math.max(8, Math.min(W - bw - 8, x)), top0 = FIELD && bx < 90 ? 72 : 8; /* フィールドから開いた戦いは、左上にフィールドの「逃げる」がかぶさるので、その下から（2026-12-06 自動改善） */
      box.style.top = Math.round(Math.max(top0, Math.min(H - bh - 8, y))) + 'px';
      box.setAttribute('data-side', side);
      /* 下をさす矢印は、さす所の真上に（2026-12-06 自動改善：吹き出しのはしに付いていて、スマホ横ではゲージでなく右の札をさして見えた） */
      if (side === 'down' && r) box.style.setProperty('--ax', Math.round(Math.max(18, Math.min(bw - 18, (r.left + r.right) / 2 - parseFloat(box.style.left)))) + 'px');
      var im = box.querySelector('img'), src = '../assets/ui/guide/' + (LION_POINT[side] || 'lion_full') + '.webp?v=3'; if (im && im.getAttribute('src') !== src) im.setAttribute('src', src);   // さす向きの絵（美術室 相棒_ライオン_案内_v01 指さし。2026-12-05）
    }
    function draw() {
      document.querySelectorAll('.tut-hl').forEach(function (e) { e.classList.remove('tut-hl'); });
      unlock();
      var s = cur(), u = st.actor;
      var hint = s && s.hint && s.wait && !s.wait();   // まだ条件がそろわない間の、ひとこと（ブレイクまでのあいだ など）
      var vis = s && show() && (!s.who || (u && u.id === s.who)) && (!s.wait || s.wait() || hint);
      if (!box) {
        box = document.createElement('div'); box.id = 'tutBox';
        box.innerHTML = '<img src="../assets/ui/guide/lion_full.webp" alt=""><div class="tw"><p></p><div class="tf"><span class="pips" aria-hidden="true"></span><button type="button" class="btn" data-nav data-act="tutOk">わかった</button></div></div><i class="ar" aria-hidden="true"></i>';
        dim = document.createElement('div'); dim.id = 'tutDim';
        /* やってみせる手（2026-12-06 自動改善。キュー763）：押してほしい札の上で、押すしぐさの光の輪が広がる（スマホのゲームの案内でよくある「ここをタップ」の波紋） */
        tap = document.createElement('div'); tap.id = 'tutTap'; tap.setAttribute('aria-hidden', 'true'); tap.innerHTML = '<i></i><i></i><b></b>';
        $('battle').appendChild(dim); $('battle').appendChild(box); $('battle').appendChild(tap);
      }
      box.classList.toggle('on', !!vis); dim.classList.remove('on'); tap.classList.remove('on');
      if (!vis) { shownKey = ''; return; }
      if (shownKey !== i + (hint ? 'h' : '')) { shownKey = i + (hint ? 'h' : ''); if (!hint) shownAt = performance.now(); }
      box.querySelector('p').innerHTML = fmt(hint ? s.hint : s.text);
      box.classList.toggle('tap', !!s.tap && !hint);
      /* いま何番目か（2026-12-05 自動改善。案763：ほかのゲームの案内でよくある「手順の点」。済んだ点は金、いまの点は大きく光る） */
      box.querySelector('.pips').innerHTML = S.length > 1 ? S.map(function (_, k) { return '<i class="' + (k < i ? 'd' : k === i ? 'c' : '') + '"></i>'; }).join('') : '';
      if (hint) { place(null); box.setAttribute('data-side', 'none'); return; }
      var sel = s.hl || s.pt, els = sel ? Array.prototype.slice.call(document.querySelectorAll(sel)).filter(function (e) { return e.offsetParent; }) : [];
      els.forEach(function (e) { e.classList.add('tut-hl'); });
      var pick = st.mode === 'target';
      if (!pick) {   // 狙いを選ぶ場面のほかは、暗くして、ほかの札を押せなくする
        dim.classList.add('on');
        lock = Array.prototype.slice.call(document.querySelectorAll('#panel button, #battle .hdrow button')).filter(function (b) { return !b.disabled && !(s.hl && b.matches(s.hl)); });
        lock.forEach(function (b) { b.disabled = true; });
        var its = nav.items(); if (!its[nav.idx]) nav.idx = 0; nav.paint(its);   // 残った札（わかった・押してほしい札）へカーソルを合わせて光らせる
      }
      fit(els, pick);
      /* 敵や札は出てくる時に動くので、しばらく測り直して穴とライオンを追いかける（2026-12-05 自動改善：穴が画面の外の位置を測っていた） */
      clearInterval(follow); var n = 0;
      follow = setInterval(function () { if (++n > 12 || !box.classList.contains('on')) { clearInterval(follow); return; } fit(els, pick); }, 150);
    }
    function fit(els, pick) {
      var r = rectOf(els);
      if (r) r = { left: Math.max(0, r.left), top: Math.max(0, r.top), right: Math.min(innerWidth, r.right), bottom: Math.min(innerHeight, r.bottom) };
      if (r && (r.right - r.left < 4 || r.bottom - r.top < 2)) r = null;   // 画面の外なら穴をあけない
      if (!pick) {
        if (r) { dim.style.left = (r.left - 6) + 'px'; dim.style.top = (r.top - 6) + 'px'; dim.style.width = (r.right - r.left + 12) + 'px'; dim.style.height = (r.bottom - r.top + 12) + 'px'; dim.classList.remove('all'); }
        else dim.classList.add('all');
      }
      place(pick ? null : r);
      /* 押す札（.sk が出ていれば技の札、なければ吹き出し）の上に、押すしぐさの輪。説明だけの段（tap）と狙いを選ぶ場面では出さない */
      var s = cur(), t = !pick && s && s.hl && !s.tap ? (els.filter(function (e) { return e.classList.contains('sk'); })[0] || els[0]) : null, b = t && t.getBoundingClientRect();
      if (b && b.width && b.top < innerHeight && b.bottom > 0) { var isSk = t.classList.contains('sk'), z = Math.round(Math.max(30, Math.min(58, b.height * (isSk ? 0.7 : 1.15))));
        /* 輪の置き場：横長の吹き出しは右寄り（まん中だと字にかかる）。技の札は名前と消費が上にあるので、下のまん中のあいた所。大きさは札の高さに合わせる（スマホ横の小さい札で、輪が札より大きくならない） */
        tap.style.left = Math.round(b.left + b.width * (isSk ? 0.5 : b.width > 90 ? 0.8 : 0.5)) + 'px'; tap.style.top = Math.round(b.top + b.height * (isSk ? 0.66 : 0.5)) + 'px'; tap.style.width = tap.style.height = z + 'px'; tap.style.margin = (-z / 2) + 'px 0 0 ' + (-z / 2) + 'px'; tap.classList.add('on'); } else tap.classList.remove('on');
    }
    function next() { i++; draw(); }
    document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#tutBox [data-act="tutOk"]')) { e.stopPropagation(); if (cur() && cur().tap && !fresh()) next(); } }, true);
    return { on: true, draw: draw, fresh: fresh, acted: function (u, c) { var s = cur(); if (s && !s.tap && s.ok && (!s.wait || s.wait()) && (!s.who || u.id === s.who) && s.ok(u, SR.skills[c.skill])) i++; }, step: function () { return i; } };
  })();
  SR.tut = TUT;   // 試し・テスト用

  // 吹き出しの選択肢（右はし）
  function menuHTML() {
    var u = st.actor, opts = B.options(u);
    var nU = opts.filter(function (o) { return SR.isSkill(o.id) && !SR.isCommon(o.id) && !SR.isLink(o.id); }).length, nC = opts.filter(function (o) { return SR.isSkill(o.id) && SR.isCommon(o.id); }).length, nL = opts.filter(function (o) { return SR.isLink(o.id); }).length;
    var brave = opts.find(function (o) { return o.id === 'basic'; }), defend = opts.find(function (o) { return o.id === 'defend'; }), scan = opts.find(function (o) { return o.id === 'scan'; });
    var sw = B.swapped ? '<button class="btn" data-nav data-act="unswap">' + (B.swapped.front ? '並べ替え' : '交代') + 'を取り消す</button>' : '<button class="btn" data-nav data-act="swap"' + (swapOutCands().length ? '' : ' disabled') + '>交代</button>';
    var h = '<div class="hdrow">' + sw + '<button class="btn" data-nav data-act="auto">おまかせ</button><button class="btn" data-nav data-act="autoOn">自動</button></div>';
    var ord = B.previewOrder(8), bi = ord.findIndex(function (o) { return o.label === '大技'; }), ws = [];
    if (bi > 0) ws.push('大技まで' + bi);
    if (u.k <= riskK()) ws.push('ブレイクゲージ危険');
    if (ws.length) h += '<div class="hdwarn">' + ws.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>';
    h += boostRow(u);
    function bub(cls, act, id, title, sub, n, ok, first) {
      return '<button class="bub ' + cls + '" data-nav' + (first ? ' data-first' : '') + ' data-act="' + act + '" data-id="' + id + '"' + (act === 'skill' ? ' data-tip="' + id + '"' : '') + (ok ? '' : ' disabled') + '>' + (n !== null ? '<span class="n">' + n + '</span>' : '') + '<b>' + title + '</b><small>' + sub + '</small></button>';
    }
    h += '<div class="bubs">' +
      bub('atk', 'skill', 'basic', '攻撃', (st.boost ? (1 + st.boost) + '回攻撃・' : 'ブレイブ攻撃・') + (brave.cost ? 'MP' + brave.cost : '消費なし'), null, brave.ok, true) +
      bub('', 'list', 'unique', SR.uniqueName(u.id), SR.names[u.id] + 'だけの技', nU, nU > 0) +
      (u.id === 'N' ? (nL ? bub('lnk', 'list', 'link', SR.LINK_NAME, '仲間と出す技', nL, nL > 0) : '') : bub('', 'list', 'common', SR.COMMON_NAME, '技の書で覚えた魔法', nC, nC > 0)) +
      (Object.keys(B.bagStart || {}).length ? bub('itm', 'list', 'item', '持ち物', '使うと番を1回使う', Object.keys(B.bag).reduce(function (s, k) { return s + B.bag[k]; }, 0), opts.some(function (o) { return o.skill.item && o.ok; })) : '') +
      (scan ? bub('', 'skill', 'scan', '調べる', '敵の弱点がわかる', null, scan.ok) : '') +
      bub('', 'skill', 'defend', '防御', '次の番まで受けるダメージ半分', null, defend.ok) + '</div>';
    return h;
  }

  function draw(snap) {
    renderField(snap);
    drawCutin();
    $('battle').classList.toggle('res', st.mode === 'result'); $('battle').classList.toggle('m-list', st.mode === 'list'); $('battle').classList.toggle('m-target', st.mode === 'target'); $('battle').classList.toggle('m-swap', st.mode === 'swap1' || st.mode === 'swap2'); $('battle').setAttribute('data-boost', st.mode === 'menu' || st.mode === 'list' || st.mode === 'target' ? st.boost || 0 : 0);
    var p = $('panel'), h = '', m = st.mode;
    if (m === 'idle') h = idleHTML();
    else if (m === 'menu') h = menuHTML();
    else if (m === 'list') h = listHTML();
    else if (m === 'target') h = targetHTML();
    else if (m === 'swap1' || m === 'swap2') h = swapHTML();
    else if (m === 'play') h = '<div class="hdrow"><button class="btn" data-nav data-act="fast">早送り</button>' + (st.auto ? '<button class="btn" data-nav data-act="autoOff">自動をやめる</button>' : '') + '</div>';
    else if (m === 'result') h = resultHTML();
    p.innerHTML = h;
    TUT.draw();
    if (m === 'result') animateResult();   // 2026-11-22 結果の演出
    nav.refresh();
  }
  // ================= キーボード・コントローラー =================
  var nav = {
    idx: 0,
    items: function () {
      var tutOk = document.querySelector('#tutBox.on.tap [data-act="tutOk"]'); if (tutOk && tutOk.offsetParent !== null) return [tutOk];   // 戦いの案内の「わかった」。札（#panel）の外にあるので数えておらず、キーボード・コントローラーだけだと、ここで先へ進めなかった（779-766）
      var scope = st.mode === 'title' || $('battle').classList.contains('hidden') ? $('title') : $('panel');
      var cur = document.body.classList.contains('fdev-win') ? null : document.getElementById('pg-' + $('title').getAttribute('data-page')); /* 頁をめくる途中、うしろに残っている前の頁の項目は数えない（2026-12-09） */
      return Array.prototype.filter.call(scope.querySelectorAll('[data-nav]'), function (b) { var pg = b.closest('.mpage'); return !b.disabled && b.offsetParent !== null && getComputedStyle(b).visibility !== 'hidden' && (!cur || !pg || pg === cur); /* 見えなくした「戻る」（町から開いたメニューのいちばん上。779-626）には、カーソルを止めない */ });
    },
    refresh: function () {
      var it = this.items();
      if (this.idx >= it.length) this.idx = 0;
      this.paint(it);
    },
    unpaint: function () { document.querySelectorAll('.focus').forEach(function (e) { e.classList.remove('focus'); }); },
    paint: function (it) {
      it = it || this.items();
      this.unpaint();
      var el = it[this.idx]; if (el) { el.classList.add('focus'); if (document.body.classList.contains('kbd')) el.scrollIntoView({ block: 'nearest' }); }
      aimHint(el); cursorTip(el);
      var pkNode = el && el.closest && document.body.classList.contains('kbd') ? el.closest('.bk-grid .node[data-tip]') : null; if (pkNode && document.getElementById('bkPick')) showTip(pkNode); /* カーソルを合わせた札の説明を、右の欄に */
    },
    move: function (d) { var it = this.items(); if (!it.length) return; this.idx = (this.idx + d + it.length) % it.length; this.paint(it); },
    // 見た目の位置で上下左右に動く。その方向に何もなければ一覧の順で前後へ。
    dir: function (name) {
      var it = this.items(); if (!it.length) return;
      var cur = it[this.idx]; if (!cur) { this.idx = 0; return this.paint(it); }
      var r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var best = -1, bestScore = Infinity;
      /* 上下は、横がかさなっている物をいちばん近いと見る（中心だけで比べると、設定の「難しさ」のような幅の広い札を飛びこしていた。779-772） */
      var off = function (q, x) { return Math.max(0, q.left - r.right, r.left - q.right) + Math.abs(x - cx) * .2; };
      it.forEach(function (el, i) {
        if (el === cur) return;
        var q = el.getBoundingClientRect(), x = q.left + q.width / 2, y = q.top + q.height / 2;
        var main, side;
        if (name === 'up') { if (q.bottom > r.top + 2) return; main = r.top - q.bottom; side = off(q, x); }
        else if (name === 'down') { if (q.top < r.bottom - 2) return; main = q.top - r.bottom; side = off(q, x); }
        else if (name === 'left') { if (q.right > r.left + 2 || Math.abs(y - cy) > Math.max(r.height, q.height)) return; main = r.left - q.right; side = Math.abs(y - cy); }
        else { if (q.left < r.right - 2 || Math.abs(y - cy) > Math.max(r.height, q.height)) return; main = q.left - r.right; side = Math.abs(y - cy); }
        var score = Math.max(0, main) + side * 2;
        if (score < bestScore) { bestScore = score; best = i; }
      });
      /* 設定で上下に行を移ったら、今えらんでいる値に乗る（前はいつも「中」や「B」に乗り、そのまま決定すると値が変わった。写しの行は「保存」が先。779-790） */
      var grp = (name === 'up' || name === 'down') && best >= 0 ? it[best].closest('#pg-settings .seg, #pg-settings .choices, #saveCopy') : null;
      if (grp && !grp.contains(cur)) { var onEl = it.filter(function (e) { return grp.contains(e) && (grp.id === 'saveCopy' || e.matches('.on, .sel')); })[0]; if (onEl) best = it.indexOf(onEl); }
      if (best >= 0) { this.idx = best; this.paint(it); }
      else this.move(name === 'up' || name === 'left' ? -1 : 1);
    },
    press: function () { var it = this.items(), el = it[this.idx]; if (!el) { this.idx = 0; this.paint(it); el = it[0]; } /* 札が減って、カーソルが無い項目をさしている時は、はじめの項目へ（779-766） */ if (!el) return; if (el.click) el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true })); /* 地図の区画（SVG）には click() が無い */ if (el.classList.contains('crow')) { var lt = document.querySelector('#pg-book .stabs [data-id="list"]'); if (lt) this.to(lt); } /* 一覧の技を選ぶと説明に変わるので、カーソルは「一覧」の見出しに残す（前は消えた。779-771） */ },
    to: function (el) { var it = this.items(), i = el ? it.indexOf(el) : -1; if (i >= 0) { this.idx = i; this.paint(it); } },
    back: function () { if (FIELD && shopOpen && st.mode === 'title') { SR.sound.se('back'); try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} return; } /* 店には「戻る」が無いので、Esc（B）は店を出る（前は何も起きず、キーでは Tab しか出る方法が無かった。779-773） */ var b = st.mode === 'title' ? Array.prototype.find.call(document.querySelectorAll('#title .mpage [data-back]'), function (x) { return x.offsetParent !== null; }) : $('panel').querySelector('[data-back]'); if (b && b.offsetParent !== null) b.click(); },
  };
  // 画面が変わったら最初の項目に合わせる
  var lastMode = null;
  var origRefresh = nav.refresh;
  /* 戦いのカーソルの置き場所（779-769）：技・持ち物の一覧を開いたら、はじめの技へ（前は上の見出しにいて、決定を押しても何も起きなかった）。
     ねらいを選ぶ所からもどったら、選んでいた技へ。命令へもどったら、開いていた命令へ（前はいつも「攻撃」だった）。決まっていなければ -1 */
  var was = { mode: '', who: '', list: '', skill: '' }, listAt = 0;
  function whereCursor(it) {
    var w = was, who = st.actor ? st.actor.id : '', same = w.who === who, r = -1;
    var find = function (f) { return it.findIndex(function (e) { return !e.disabled && f(e); }); };
    if (st.mode === 'list') { listAt = performance.now(); if (same && w.mode === 'target' && w.skill) r = find(function (e) { return e.classList.contains('sk') && e.getAttribute('data-id') === w.skill; }); if (r < 0) r = find(function (e) { return e.classList.contains('sk'); }); }
    else if (st.mode === 'menu' && same && (w.mode === 'list' || w.mode === 'target' || w.mode === 'swap')) r = find(function (e) { return w.mode === 'swap' ? e.getAttribute('data-act') === 'swap' : e.classList.contains('bub') && e.getAttribute('data-id') === (w.list || w.skill); });
    was = { mode: st.mode, who: who, list: st.list || '', skill: st.skill ? (st.skill.id || st.skill) : '' };
    return r;
  }
  nav.refresh = function () { var key = st.mode + (st.actor ? st.actor.id : '') + (st.list || ''); if (key !== lastMode) { var it0 = this.items(), f = it0.findIndex(function (e) { return e.hasAttribute('data-first') && !e.disabled; }); var w = whereCursor(it0); this.idx = w >= 0 ? w : f < 0 ? 0 : f; lastMode = key; } origRefresh.call(this); };

  /* 「逃げる」はフィールド側（親のページ）のボタンなので、キーボード・コントローラーではさわれなかった（779-767）。
     命令を選ぶ所で Esc（B）→ カーソルが「逃げる」へ。決定で逃げる。もう一度 Esc か矢印で、命令へもどる */
  var fleeSel = false;
  function setFlee(on) {
    if (fleeSel === on) return; fleeSel = on; document.body.classList.toggle('flee-sel', on);
    try { parent.postMessage({ type: 'sr-battle-flee', on: on }, location.origin); } catch (e) {}
  }
  /* 戦いの右上の2つ（アイコンの説明・小さなメニュー）も、キーボード・コントローラーで使う（779-768）：H（Y）で説明、V（Select）でメニュー。
     開いている間は、その中だけを動かす（前は、説明を開いたまま Esc を押すと、うしろの「逃げる」や命令が動いていた）。受けたら true */
  function corner(name) {
    var ovl = $('icovl'), box = document.querySelector('.sndbox'); if (!ovl || !box || fpage || st.mode === 'title' || st.mode === 'result') return false;
    if (!ovl.classList.contains('hidden')) {
      if (name === 'up' || name === 'down') ovl.querySelector('.iob').scrollBy({ top: name === 'up' ? -90 : 90 });
      else if (name === 'a' || name === 'b' || name === 'y') $('icoClose').click();
      return true;
    }
    if (box.classList.contains('open')) {
      var bs = Array.prototype.filter.call(box.querySelectorAll('.btn'), function (b) { return b.offsetParent !== null; }), i = bs.findIndex(function (b) { return b.classList.contains('focus'); });
      if (name === 'b' || name === 'select') { box.classList.remove('open'); SR.sound.se('back'); nav.paint(); }
      else if (name === 'up' || name === 'down') { i = i < 0 ? 0 : (i + (name === 'up' ? -1 : 1) + bs.length) % bs.length; nav.unpaint(); bs[i].classList.add('focus'); SR.sound.se('tick'); }
      else if (name === 'a' && i >= 0) { bs[i].click(); }
      return true;
    }
    if (document.querySelector('#tutBox.on')) return false;
    if (name === 'y') { $('icoBtn').click(); return true; }
    if (name === 'select') { $('mnuBtn').click(); if (box.classList.contains('open')) { var f = box.querySelector('.btn'); nav.unpaint(); if (f) f.classList.add('focus'); } return true; }
    return false;
  }
  /* ステータスと技の書では、L・R（キーは Q・E）で前の人・次の人へ（779-772） */
  function turnWho(d) {
    var q = '#pg-' + $('title').getAttribute('data-page') + ' ', get = function () { return Array.prototype.filter.call(document.querySelectorAll(q + '[data-stsel],' + q + '.lo-who'), function (e) { return e.offsetParent !== null; }); };
    var a = get(), i = a.findIndex(function (e) { return e.matches('.on,.sel'); }); if (a.length < 2 || i < 0) return;
    i = (i + d + a.length) % a.length; a[i].click(); nav.to(get()[i]);
  }
  function input(name) {
    document.body.classList.add('kbd');
    var ae = document.activeElement; if (ae && ae.blur && ae.closest('#title') && !/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) ae.blur(); /* ブラウザの枠がもとの札に残り、カーソルが2つあるように見えた（手記の目次。779-772） */
    if (corner(name)) return;
    if (fleeSel && st.mode !== 'menu') setFlee(false);
    if (fleeSel) { if (name === 'a') { setFlee(false); SR.sound.se('ok'); try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} } else { setFlee(false); SR.sound.se('tick'); } return; }
    if (name === 'b' && FIELD && !fpage && st.mode === 'menu' && !document.querySelector('#tutBox.on, #panel [data-back]')) { setFlee(true); SR.sound.se('tick'); return; }
    if (name === 'a' && ((st.mode === 'menu' && performance.now() - menuAt < MENU_WAIT) || TUT.fresh())) return;
    if (name === 'a' && st.mode === 'list' && performance.now() - listAt < 250) return; /* 一覧が開いた瞬間の二度押しで、はじめの技が出ないように（779-769） */
    if (name === 'a' && shopOpen && performance.now() - shopAt < 800) return; /* 店が開いたばかりは決定を受けない（779-765）。店の人との会話を連打で送ると、そのまま薬草を買い続けていた */
    /* コントローラーで、ライオンの案内と地図の大きい絵を開け閉めする（2026-11-30 サニー「コントローラーでやった時の操作感」）：地図の大きい絵は A・B でとじる。Y（キーは H）でライオンの案内を入れる／切る（案内は、カーソルを合わせた項目についてくる。サニー「ライオンでこんな感じに」） */
    var tmBig = document.querySelector('#mapBox .tm-big'); if (tmBig) { var tmGo = tmBig.querySelector('.tm-bgo'); var tmBs = tmBig.querySelectorAll('button'), tmCur = tmBig.querySelector('.tmf') || tmGo; if (name === 'b') tmBig.click(); else if (name === 'a') (tmCur || tmBig).click(); else if (tmBs.length > 1 && /^(left|right|up|down)$/.test(name)) { var tmNext = tmBs[name === 'left' || name === 'up' ? 0 : tmBs.length - 1]; if (tmNext !== tmCur) { Array.prototype.forEach.call(tmBs, function (x) { x.classList.toggle('tmf', x === tmNext); }); SR.sound.se('tick'); } tmNext.focus(); } return; } /* 矢印で「ここへ行く」と「閉じる」を行き来し、A で選んだほうを押す（前は矢印でカーソルが消え、「閉じる」を選べなかった。779-789）。B：とじる */
    if (name === 'y') { var lgBtn = document.getElementById('lionBtn'); if (lgBtn && !lgBtn.hidden) lgBtn.click(); return; }
    /* メニューの中でも V（Select）で地図へ。地図でもう一度押すと、メニューの最初へ（キーボードの V は、メニューの中では効いていなかった。2026-11-30） */
    if (name === 'select') { if (FIELD && fpage) goPage($('title').getAttribute('data-page') === 'map' ? 'menu' : 'map'); return; }
    if (st.mode === 'play') { if (name === 'a' || name === 'start') speed = 0.25; return; }
    if (name === 'up' || name === 'down' || name === 'left' || name === 'right') { var before = nav.idx; nav.dir(name); if (nav.idx !== before) { var on = nav.items()[nav.idx]; if (on && on.matches('[data-stsel]:not(.on)')) on.click(); /* ステータスの顔は、カーソルを合わせただけでその人に変わる（779-772） */ else SR.sound.se('tick'); } }
    else if ((name === 'l' || name === 'r') && st.mode === 'title' && FIELD) turnWho(name === 'l' ? -1 : 1);
    else if (name === 'a') nav.press();
    else if (name === 'b') nav.back();
    else if (st.mode === 'title') { if (name === 'start' && !FIELD) start(); } /* フィールドのメニューでは戦いを始めない（2026-12-09：S キーで、いきなり戦いが始まっていた） */
    else if (st.mode === 'result') { if (name === 'start') { if (FIELD) nav.press(); else start(); } } /* フィールドの戦いの結果では、A と同じ「先へ」。終わった戦いをやり直さない（2026-12-09） */
    else if (name === 'l') cycleActor(-1);
    else if (name === 'r') cycleActor(1);
    else if (name === 'x') startSwap();
    else if (name === 'start') { st.auto = true; setAuto(st.actor); run(); }
  }
  /* 町の画面の「閉じる Tab」の札を、コントローラーの間は「Start」に（779-804） */
  function padUi(on) { if (FIELD) try { parent.document.body.classList.toggle('pad-ui', on); } catch (er) {} }
  document.addEventListener('keydown', function (e) {
    var map = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'a', ' ': 'a', z: 'a',
      Escape: 'b', Backspace: 'b', q: 'l', e: 'r', c: 'x', s: 'start', h: 'y', v: 'select', V: 'select', H: 'y' };
    if (FIELD) { map.w = 'up'; map.a = 'left'; map.s = 'down'; map.d = 'right'; } /* 町を歩く WASD のまま、カーソルを動かせる（2026-12-09） */
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var n = map[e.key]; if (!n) return;
    document.body.classList.add('keyb'); padUi(false); e.preventDefault(); if (e.repeat && n === 'a' && st.mode !== 'play') return; /* 押しっぱなしの決定では、結果を閉じない・店で買い続けない（779-764・765）。動きの早送りだけは効く */ input(n);
  });
  document.addEventListener('mousedown', function () { document.body.classList.remove('kbd'); padUi(false); setFlee(false); });
  document.addEventListener('touchstart', function () { document.body.classList.remove('kbd'); }, { passive: true });

  // ゲームパッド（標準配置：0=A 1=B 2=X 4=L 5=R 9=START 12〜15=十字キー）
  var padPrev = {}, padHold = {}, padWasIdle = true;
  var padMap = { 0: 'a', 1: 'b', 2: 'x', 3: 'y', 4: 'l', 5: 'r', 8: 'select', 9: 'start', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
  (function poll() {
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    // フィールドのメニュー（?field=1&page=…）は、控え（まだ #battle-overlay として出ていない）の間は読まない（隠れた控えのメニューが、フィールドで押した Start で戦闘を始めていた。2026-11-30）。押し具合だけは覚え、前に出たときに押しっぱなしを「押した」と取りちがえない
    var padIdle = false; if (FIELD && fpage) { try { padIdle = !window.frameElement || !window.frameElement.closest("#battle-overlay"); } catch (er) {} }
    // 控えから前に出た最初の一回は、押し具合を覚えるだけ（隠れている間は描画の合図が止まり、開けた Start を押しっぱなしのまま「押した」と取って、すぐ閉じていた）
    var padWake = FIELD && fpage && padWasIdle && !padIdle; padWasIdle = padIdle; if (padWake) padIdle = true;
    for (var p = 0; p < pads.length; p++) {
      var gp = pads[p]; if (!gp) continue;
      var axUp = gp.axes[1] < -0.6, axDn = gp.axes[1] > 0.6, axL = gp.axes[0] < -0.6, axR = gp.axes[0] > 0.6;
      Object.keys(padMap).forEach(function (k) {
        var on = gp.buttons[k] && gp.buttons[k].pressed;
        if (k === '12') on = on || axUp; if (k === '13') on = on || axDn; if (k === '14') on = on || axL; if (k === '15') on = on || axR;
        var key = p + ':' + k, now = performance.now();
        if (on && !padPrev[key] && padIdle) { padHold[key] = now + 400; }
        else if (on && !padPrev[key] && FIELD && fpage && padMap[k] === "start") { try { parent.postMessage({ type: "sr-battle-close" }, location.origin); } catch (er) {} } // メニューでは Start で閉じる（Tab と同じ）
        else if (on && !padPrev[key] && padMap[k] === 'select') { if (FIELD && fpage) { document.body.classList.add('kbd'); goPage($('title').getAttribute('data-page') === 'map' ? 'menu' : 'map'); } } /* Select：地図（もう一度で、メニューの最初へ。2026-11-30 サニー「セレクトボタンでマップにしよう」）。戦闘では何もしない */
        else if (on && !padPrev[key]) { document.body.classList.remove('keyb'); padUi(true); input(padMap[k]); padHold[key] = now + 400; }
        else if (on && !padIdle && k >= 12 && now > padHold[key]) { input(padMap[k]); padHold[key] = now + 120; }
        padPrev[key] = on;
      });
    }
    requestAnimationFrame(poll);
  })();

  drawTitle();
  // 2026-11-22 フィールド（STERNENRING_RPG_NEXT）の上に重ねて開くとき（作者「1で森に敵が見えていて、ぶつかると戦闘」）：
  // ?field=1&enc=<敵の組> でタイトルをとばしてすぐ戦闘に入る。勝ち負けが出たら親の画面（フィールド）へ知らせる。ふだんの開き方は変わらない
  // ?field=1&page=status：フィールドのステータスメニューとして、そのページだけを開く（戦闘はしない）。そのページの「戻る」（Bボタン・Esc も）で親へ「閉じて」と知らせる（2026-11-22 作者「ステータスメニューを追加」）
  var fpage = FIELD && FP.get('page');
  if (fpage && (document.getElementById('pg-' + fpage) || fpage === 'fdev')) {
    document.body.classList.add('field-page'); if (fpage !== 'fdev') goPage(fpage);
    (function () { // 短編（推理短編「返し忘れた灯り」。2026-11-29 MYSTERY-LANTERN）：メニューの札の下に小さく。押すと、いまの場所を覚えて短編の舞台へ（フィールドが行う）
      var side = document.querySelector('#pg-menu .rpg-side'); if (!side || document.getElementById('logBtn')) return;
      /* 本棚のボタンは消した（2026-12-05 サニー「本棚のボタンいらない」：手記の目次の「ミニゲームの手記」「謎解きの手記」から） */
      var row = document.createElement('div'); row.className = 'story-row'; row.style.cssText = 'display:flex;gap:6px;justify-content:flex-end;flex-wrap:nowrap';   // 会話の記録
      var lg = document.createElement('button'); lg.id = 'logBtn'; lg.type = 'button'; lg.className = 'btn mini story-btn'; lg.setAttribute('data-nav', ''); lg.textContent = '会話の記録'; lg.style.marginLeft = '0';   // 2026-11-30：読んだ言葉を読み返す（町では L キー）
      lg.addEventListener('click', function () { try { parent.postMessage({ type: 'sr-backlog' }, location.origin); } catch (e) {} });
      row.appendChild(lg); side.appendChild(row);
    })();
    (function () { // 冒険の記録の写し（2026-11-30 自動改善）：設定に「写しを保存」「写しから戻す」。iPhone で保存が消えたとき・別の端末へ移すとき用。読み書きはフィールド（親）が行う
      var body = document.querySelector("#pg-settings .mbody"), snd = body && body.querySelector("[data-snd]"); if (!body || !snd || document.getElementById("saveCopy")) return;
      var h = document.createElement("h3"); h.textContent = "冒険の記録の写し";
      var row = document.createElement("div"); row.className = "row"; row.id = "saveCopy";
      row.innerHTML = "<button class=\"btn\" type=\"button\" data-nav data-copy=\"out\">写しを保存（ファイル）</button><button class=\"btn\" type=\"button\" data-nav data-copy=\"in\">写しから戻す</button><input type=\"file\" accept=\"application/json,.json\" hidden>";
      var note = document.createElement("div"); note.className = "small"; note.textContent = "ブラウザの保存が消えたときや、別の端末へ移すときに。戻すと、いまの記録は写しの中身に入れかわる。";
      var after = snd.closest(".row"); after.after(h, row, note);
      var file = row.querySelector("input");
      row.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-copy]"); if (!b) return;
        if (b.getAttribute("data-copy") === "out") { try { parent.postMessage({ type: "sr-save-export" }, location.origin); } catch (er) {} }
        else file.click();
      });
      file.addEventListener("change", function () {
        var f = file.files && file.files[0]; file.value = ""; if (!f) return;
        f.text().then(function (t) {
          var when = ""; try { var at = new Date(JSON.parse(t).exportedAt); if (!isNaN(at)) when = "（" + (at.getMonth() + 1) + "月" + at.getDate() + "日 " + at.getHours() + "時" + String(at.getMinutes()).padStart(2, "0") + "分の写し）"; } catch (er) {}   // いつの写しかを見せる（2026-11-30）
          if (!confirm("写し「" + f.name + "」" + when + "の記録に入れかえます。いまの記録は消えます。よろしいですか？")) return;
          try { parent.postMessage({ type: "sr-save-import", text: t }, location.origin); } catch (er) {}
        });
      });
    })();
    // 開発者の窓（2026-11-22 作者「開発者メニューは画面の様子を見ながら確認したいから半透明のウィンドウで」）：うしろのフィールドが見えるよう、ページの地を半透明に
    if (fpage === 'fdev') { document.body.classList.add('fdev-win'); var fw = document.createElement('style'); fw.textContent = 'html,body{background:transparent!important}body.fdev-win #title,body.fdev-win #title::before,body.fdev-win #title::after{background:transparent!important}body.fdev-win .mpage{background:rgba(16,12,10,.72)!important;border-radius:10px}body.fdev-win .mpage::before{inset:4px}body.fdev-win .mpage .mbody,body.fdev-win .mpage .mhead{background:none!important}body.fdev-win #pg-fdev .mback{display:none}'; document.head.appendChild(fw); setTimeout(function () { goPage('fdev'); try { parent.postMessage({ type: 'sr-field-ready' }, location.origin); } catch (e) {} }, 0); }
    var fst = document.createElement('style'); fst.textContent = 'body.field-page .mpage{padding-left:max(12px,1.5vw)!important;padding-right:max(12px,1.5vw)!important}body.field-page .rpg-party>.rpm{flex:1 1 0;max-height:150px}body.field-page .fm-measure .rpg-party>.rpm{flex:none}body.field-page #title{perspective:1800px}body.field-page .mpage.pg-turn{transform-origin:0 50%;animation:fpturn .5s cubic-bezier(.2,.8,.25,1) both}@keyframes fpturn{from{transform:rotateY(-80deg);filter:brightness(.45)}to{transform:none;filter:none}}body.field-page .mpage.pg-turn-back{transform-origin:100% 50%;animation:fpturnb .5s cubic-bezier(.2,.8,.25,1) both}@keyframes fpturnb{from{transform:rotateY(80deg);filter:brightness(.45)}to{transform:none;filter:none}}'; document.head.appendChild(fst);   // 横の上限（1200px）をはずし、一覧の行は残りの高さまでのびる
    // フィールドのメニューは画面いっぱいに（2026-11-22 作者「これもうちょっと全体的に使えませんか」）：メニューの中身（一覧と右の項目）の大きさを測り、
    // 画面に入るいちばん大きな倍率（2倍まで）に広げる。画面の大きさが変わったとき・メニューに戻ったときに測り直す
    // 隊列（2026-11-22 サニー「仲間の隊列を組めるようにして、その通りの順番で並ぶ」）：フィールドのメニューにだけ「隊列」を足す。
    // 5人を並べ、1人を押してからもう1人を押すと入れかわる。並びは保存し、親（フィールド）へ知らせる。フィールドでは、この順に並んで歩く（先頭が主人公の位置）
    (function () {
      var FKEY = 'sr-field-formation-v1', ID2 = { N: 'nacht', V: 'volt', F: 'flare', S: 'serena', L: 'licht' };
      var order = null; try { order = JSON.parse(SRS.getItem(FKEY)); } catch (e) {}
      if (!Array.isArray(order) || order.length !== 5) order = ['nacht', 'volt', 'flare', 'serena', 'licht'];
      var NAME = {}, CODE = {}; Object.keys(ID2).forEach(function (k) { NAME[ID2[k]] = SR.names[k]; CODE[ID2[k]] = k; });
      var cmd = document.querySelector('#pg-menu .rpg-cmd');
      if (cmd) { var b = document.createElement('button'); b.className = 'rcmd'; b.setAttribute('data-nav', ''); b.setAttribute('data-page', 'formation');
        b.innerHTML = '<svg viewBox="0 0 32 32"><circle cx="8" cy="12" r="3"/><circle cx="16" cy="12" r="3"/><circle cx="24" cy="12" r="3"/><path d="M4 24 Q8 18 12 24 M12 24 Q16 18 20 24 M20 24 Q24 18 28 24"/></svg><b>隊列</b>';
        cmd.insertBefore(b, cmd.children[1] || null); }
      var pg = document.createElement('div'); pg.className = 'mpage'; pg.id = 'pg-formation';
      pg.innerHTML = '<div class="mhead"><button class="btn mback" data-nav data-back data-page="menu">戻る</button><h2>隊列</h2></div><div class="mbody"><p class="fmnote">フィールドを歩くときの並び順。1人を押してから、入れかえたい人を押す</p><div class="fmrow" id="fmRow"></div></div>';
      var anchor = document.getElementById('pg-status'); anchor.parentNode.insertBefore(pg, anchor);
      /* ステータスの上に「隊列を変える」、隊列の「戻る」はステータスへ（右の札からは外した。2026-11-30 サニー） */
      var sh = anchor.querySelector('.mhead'); if (sh && !sh.querySelector('[data-page="formation"]')) { var fb = document.createElement('button'); fb.className = 'btn fm-go'; fb.setAttribute('data-nav', ''); fb.setAttribute('data-page', 'formation'); fb.textContent = '隊列を変える'; sh.appendChild(fb); }
      var fbk = pg.querySelector('[data-back]'); if (fbk) fbk.setAttribute('data-page', 'status');
      /* 遊び方は設定の中へ */
      var sb = document.querySelector('#pg-settings .mbody'); if (sb && !document.getElementById('helpGo')) { var hr = document.createElement('div'); hr.className = 'row'; hr.id = 'helpGo'; hr.innerHTML = '<button class="btn" data-nav data-page="help">遊び方を読む</button>'; sb.insertBefore(hr, sb.firstChild); }
      var hb = document.querySelector('#pg-help [data-back]'); if (hb) hb.setAttribute('data-page', 'settings');
      var st = document.createElement('style');
      st.textContent = '#title[data-page="formation"] #pg-formation{display:flex}' +
        '.fmnote{text-align:center;color:#e8dcb8;margin:10px 0 4px;letter-spacing:.08em}' +
        '.fmrow{flex:1;display:flex;gap:min(2vw,22px);align-items:center;justify-content:center;padding:2vh 2vw}' +
        '.fmc{position:relative;flex:1 1 0;max-width:230px;aspect-ratio:3/5;border:2px solid rgba(232,195,114,.45);background:linear-gradient(180deg,rgba(40,34,90,.85),rgba(14,12,34,.95));overflow:hidden;cursor:pointer;transform:skewX(-8deg);transition:transform .2s,border-color .2s,box-shadow .2s}' +
        '.fmc img{position:absolute;left:50%;top:4%;height:118%;transform:translateX(-50%) skewX(8deg);pointer-events:none}' +
        '.fmc .fmn{position:absolute;left:0;right:0;bottom:0;padding:22px 0 8px;text-align:center;background:linear-gradient(180deg,rgba(8,8,24,0),rgba(8,8,24,.92) 55%);transform:skewX(8deg)}' +
        '.fmc .fmn b{display:block;font-family:"Shippori Mincho B1",serif;font-weight:800;font-size:clamp(14px,1.6vw,22px);letter-spacing:.25em;color:#ffe3a0}' +
        '.fmc .fmi{position:absolute;left:8px;top:6px;font-family:Cinzel,serif;font-weight:900;font-size:clamp(20px,2.6vw,38px);color:#f2d48a;text-shadow:0 0 8px rgba(0,0,0,.9);transform:skewX(8deg)}' +
        '.fmc .fmi small{display:block;font-family:"Shippori Mincho B1",serif;font-size:max(.38em,12px);letter-spacing:.2em;color:#e8dcb8}' +
        '.fmc:hover,.fmc.focus{border-color:#f2d48a;transform:skewX(-8deg) translateY(-4px)}' +
        '.fmc.sel{border-color:#fff3c8;box-shadow:0 0 0 3px rgba(242,212,138,.8),0 0 24px rgba(242,212,138,.6);transform:skewX(-8deg) translateY(-10px)}';
      document.head.appendChild(st);
      var sel = null;
      function draw() {
        var row = document.getElementById('fmRow'); if (!row) return;
        /* まだ仲間になっていない人は出さない（序盤に フレア・セレナ・リヒト まで並んでいた。メニューの一覧と同じく、隊にいる人だけ。2026-12-05 自動改善） */
        var memF = SR.fieldCtx && SR.fieldCtx.members, shown = 0;
        row.innerHTML = order.map(function (id, i) {
          if (memF && memF.length && CODE[id] !== 'N' && memF.indexOf(CODE[id]) < 0) return '';
          var no = shown++;
          return '<div class="fmc' + (sel === i ? ' sel' : '') + '" data-nav data-fm="' + i + '"><img src="img/' + id + '_ready.webp" alt=""><div class="fmi">' + (no + 1) + '<small>' + (no === 0 ? '先頭' : '') + '</small></div><div class="fmn"><b>' + (NAME[id] || id) + '</b></div></div>';
        }).join('');
      }
      function tell() { try { parent.postMessage({ type: 'sr-formation', order: order.slice() }, location.origin); } catch (e) {} }
      pg.addEventListener('click', function (ev) {
        var c = ev.target.closest('[data-fm]'); if (!c) return;
        var i = +c.getAttribute('data-fm');
        if (sel === null) { sel = i; SR.sound.se('tick'); }
        else if (sel === i) { sel = null; }
        else {
          /* 入れかえの動き（2026-11-30 自動改善：一瞬で切りかわり、だれとだれが入れかわったか分かりにくかった）：2人の札が、もとの場所から新しい場所へすべって入れかわる */
          var a = sel, row0 = document.getElementById('fmRow'), ca = row0 && row0.querySelector('[data-fm="' + a + '"]'), cb = c, ra = ca && ca.getBoundingClientRect(), rb = cb.getBoundingClientRect();
          var t = order[sel]; order[sel] = order[i]; order[i] = t; sel = null; try { SRS.setItem(FKEY, JSON.stringify(order)); } catch (e) {} tell(); SR.sound.se('swap');
          draw(); if (nav && nav.refresh) nav.refresh();
          var calm = document.body.classList.contains('calm-motion') || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
          if (ra && !calm) { var row1 = document.getElementById('fmRow'), na = row1.querySelector('[data-fm="' + a + '"]'), nb = row1.querySelector('[data-fm="' + i + '"]');
            [[na, rb], [nb, ra]].forEach(function (p) { var el = p[0], from = p[1]; if (!el || !el.animate) return; var to = el.getBoundingClientRect(), dx = from.left - to.left;
              el.animate([{ transform: 'translateX(' + dx + 'px) skewX(-8deg) translateY(-14px)', zIndex: 2 }, { transform: 'translateX(' + (dx / 2) + 'px) skewX(-8deg) translateY(-22px)', offset: .5 }, { transform: 'skewX(-8deg)' }], { duration: 360, easing: 'cubic-bezier(.3,.7,.3,1)' }); }); }
          return;
        }
        draw(); if (nav && nav.refresh) nav.refresh();
      });
      new MutationObserver(function () { if ($('title').getAttribute('data-page') === 'formation') { sel = null; draw(); if (document.body.classList.contains('kbd')) nav.to(pg.querySelector('[data-fm]')); /* 札を描き直すとカーソルが消えていた（779-772） */ } }).observe($('title'), { attributes: true, attributeFilter: ['data-page'] });
      draw();
    })();
    // 設定の統一（2026-11-22 作者「設定を統一しよう」）：フィールドのメニューの「設定」に、フィールドと戦闘で共通の設定をまとめる。
    // 曲・効果音の大きさ（なし・小・中・大）、表示（紙の舞台・平面）、内装（絵・ドット）、カメラの調整、全画面。
    // 値は冒険の記録の sr-settings-v1 に書き、親（フィールド）へ知らせる（sr-settings）。カメラは親が開く（sr-open-camera）
    (function () {
      var SKEY = 'sr-settings-v1';
      function get() { var s = null; try { s = JSON.parse(SRS.getItem(SKEY)); } catch (e) {} return Object.assign({ se: 'mid', bgm: 'mid', amb: 'mid', render: 'paper', pixelRoom: false, time: 'night', motion: 'normal', shake: 'strong', buzz: 'on', press: 'off', text: 'normal', advance: 'self', ruby: 'off', minimap: 'off' }, s || {}); }
      function put(s) { try { SRS.setItem(SKEY, JSON.stringify(s)); } catch (e) {} try { parent.postMessage({ type: 'sr-settings' }, location.origin); } catch (e) {} }
      var LV = [['off', 'なし'], ['low', '小'], ['mid', '中'], ['high', '大']];
      var sec = document.querySelector('#pg-settings [data-snd="bgm"]'); sec = sec && sec.closest('.row');
      if (!sec) return;
      sec.style.display = 'none';
      var box = document.createElement('div'); box.className = 'fset'; sec.parentNode.insertBefore(box, sec);
      var st = document.createElement('style');
      st.textContent = '.fset{display:grid;grid-template-columns:1fr;gap:8px 14px;margin:6px 0 10px}.fset .fcol{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;align-items:center;align-content:start}.fset .fcol>span{color:#e8dcb8;letter-spacing:.12em}.fset .seg{display:flex;flex-wrap:wrap;gap:6px}.fset .seg button.on{background:linear-gradient(180deg,rgba(150,112,36,.9),rgba(70,46,10,.95));color:#fff6dc;border-color:#f2d48a}';
      document.head.appendChild(st);
      function seg(key, opts) { var s = get(); return '<div class="seg">' + opts.map(function (o) { return '<button class="btn mini' + (String(s[key]) === String(o[0]) ? ' on' : '') + '" data-nav data-fset="' + key + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
      function draw() {
        /* 音の項目と、見た目・動きの項目を、それぞれ1つの列にまとめる（広い画面では左が音、右が見た目。狭い画面では音が先。2026-12-04 自動改善：音の4つが左右に散らばっていた） */
        box.innerHTML = '<div class="fcol"><span>曲の大きさ</span>' + seg('bgm', LV) + '<span>環境音の大きさ</span>' + seg('amb', LV) + '<span>効果音の大きさ</span>' + seg('se', LV) +   /* 環境音（町のざわめき）は曲と別に（2026-12-04 サニー「環境音のオンオフや大きさを変えたい」） */
          '<span>押した音（試し）</span>' + seg('press', [['off', 'なし'], ['A', 'A'], ['B', 'B']]) + '</div><div class="fcol">' +
          '<span>メニューの動き</span>' + seg('motion', [['normal', 'ふつう'], ['calm', '少なく']]) +
          '<span>画面のゆれ</span>' + seg('shake', [['strong', '強い'], ['weak', '弱い'], ['off', 'なし']]) +   /* 2026-12-31 戦いのゆれ。はじめは今までと同じ「強い」 */
          (navigator.vibrate && window.matchMedia && matchMedia('(pointer: coarse)').matches ? '<span>ふるえ</span>' + seg('buzz', [['on', 'あり'], ['off', 'なし']]) : '') +   /* ふるえる端末にだけ出す（iPhone のブラウザはふるえない） */
          '<span>会話の文字</span>' + seg('text', [['normal', 'ふつう'], ['large', '大きく']]) +   /* 2026-11-29 自動改善：スマホで読みやすく（フィールドの吹き出し・会話の箱） */
          '<span>会話の送り</span>' + seg('advance', [['self', '自分で'], ['auto', '自動']]) +   /* 2026-12-31 自動は、読む時間だけ待って次の言葉へ（src/main.js autoStep） */
          '<span>ふりがな</span>' + seg('ruby', [['off', 'なし'], ['on', 'あり']]) +   /* 2026-12-31 むずかしい漢字にだけ（src/ui/ruby.js） */
          '<span>ミニマップ</span>' + seg('minimap', [['off', 'なし'], ['on', 'あり']]) +   /* 2026-11-30 サニー「ミニマップは欲しい人だけみれる設定に」：はじめは なし */
          '<span>画面</span><div class="seg"><button class="btn mini" data-nav data-ffs>全画面</button></div></div>';
        if (nav && nav.refresh) nav.refresh();
      }
      box.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-fset]');
        if (b) { var s = get(), k = b.getAttribute('data-fset'), v = b.getAttribute('data-v'); s[k] = k === 'pixelRoom' ? v === 'true' : v; put(s); draw(); motion(); if (k === 'press') { if (v !== 'off') pressPlay(true); } else SR.sound.se('tick'); return; }
        if (ev.target.closest('[data-fcam]')) { try { parent.postMessage({ type: 'sr-open-camera' }, location.origin); } catch (e) {} }
        if (ev.target.closest('[data-ffs]')) { try { parent.postMessage({ type: 'sr-fullscreen' }, location.origin); } catch (e) {} }   // 全画面はゲーム全体（親）で
      });
      // メニューの動きを少なく（昼の案16・provisional）：めくり・見出しのインク・飾りの光・技のインクの線を止めて、すぐ切りかえる。酔いやすい人と、重いスマホのため
      function motion() { document.body.classList.toggle('calm-motion', get().motion === 'calm'); }
      // 札を押したときの紙の音（2026-11-29、音声室の候補 AUDIO-MENU-PAPER-PRESS-20261127 の A・B。サニーの録音から切り出し。provisional）：
      // まだ選んでいないので、はじめは「なし」。設定の「押した音（試し）」で A・B を聞き比べる。大きさは効果音の大きさに合わせる
      var PRESS = { A: 'audio/menu-press/paper_press_A_v01.wav', B: 'audio/menu-press/paper_press_B_v01.wav' }, pressAt = 0;
      function pressPlay(force) {
        var s = get(), src = PRESS[s.press], vol = { off: 0, low: 0.35, mid: 0.6, high: 0.9 }[s.se] || 0;
        var muted = false; try { muted = /[?&]mute=1/.test(parent.location.search + location.search); } catch (e) {} if (!src || !vol || muted) return; var now = performance.now(); if (!force && now - pressAt < 70) return; pressAt = now;   // 連打でも重なりすぎない
        try { var a = new Audio(src); a.volume = vol; var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
      }
      document.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.rcmd, .mbody .btn, .mhead .btn') && !e.target.closest('[data-fset="press"]')) pressPlay(false); }, true);
      motion();
      new MutationObserver(function () { if ($('title').getAttribute('data-page') === 'settings') draw(); }).observe($('title'), { attributes: true, attributeFilter: ['data-page'] });
      draw();
    })();
    // 開発者メニュー（2026-11-22 作者「開発者メニューを作ってほしい」）：フィールドのメニューにだけ「開発者」を足す。
    // ワープ・すぐ戦う・時期・ランダムの戦闘・倒した敵を戻す・お金・試しの出来事をもう一度・記録をはじめから・座標を出す。戦闘の数字の調整（開発者設定）へも行ける。
    // フィールドで行うものは親へ知らせる（sr-dev）。時期・お金は戦闘の育ちをここで書く（冒険の記録に入る）
    (function () {
      var cmd = document.querySelector('#pg-menu .rpg-cmd');
      // プレイの画面と開発の画面を分ける（2026-11-22 作者「時期も開発だけが見えてればいい。プレイ画面と開発画面がごちゃごちゃにならないように整理して」）：
      // メニューに「開発者」は出さない（F2・右上の「開発」だけ）。設定の開発用の項目・技の書と状態の「時期」はフィールドでは隠す
      if (false) { var b = document.createElement('button'); b.className = 'rcmd'; b.setAttribute('data-nav', ''); b.setAttribute('data-page', 'fdev');
        b.innerHTML = '<svg viewBox="0 0 32 32"><path d="M8 24 L16 8 L24 24 Z M16 14 L16 19 M16 21.5 L16 22"/></svg><b>開発者</b>'; cmd.appendChild(b); }
      (function () {
        var sp = document.getElementById('pg-settings'), hide = false;
        if (sp) Array.prototype.forEach.call(sp.querySelectorAll('.mbody > *'), function (el) { if (el.tagName === 'H3') hide = /^開発/.test(el.textContent); if (hide) el.style.display = 'none'; });
        var dvBack = document.querySelector('#pg-dev .mback'); if (dvBack) dvBack.setAttribute('data-page', 'fdev');
        var hs = document.createElement('style'); hs.textContent = '.bk-era .small,.bk-era [data-lo="era"]{display:none!important}'; document.head.appendChild(hs);
      })();
      var pg = document.createElement('div'); pg.className = 'mpage'; pg.id = 'pg-fdev';
      pg.innerHTML = '<div class="mhead"><button class="btn mback" data-nav data-back data-page="menu">戻る</button><h2>開発者</h2></div><div class="mbody scroll"><div class="fdev" id="fdevBox"></div></div>';
      var anchor = document.getElementById('pg-status'); anchor.parentNode.insertBefore(pg, anchor);
      var st = document.createElement('style');
      st.textContent = '#title[data-page="fdev"] #pg-fdev{display:flex}.fdev{display:grid;grid-template-columns:auto 1fr;gap:10px 14px;align-items:center;padding:8px 4px}.fdev>span{color:#e8dcb8;letter-spacing:.12em}.fdev .seg{display:flex;flex-wrap:wrap;gap:6px}.fdev .seg button.on{background:linear-gradient(180deg,rgba(150,112,36,.9),rgba(70,46,10,.95));color:#fff6dc;border-color:#f2d48a}.fdev .note{grid-column:1/3;font-size:12px;color:#bfb49a}';
      document.head.appendChild(st);
      function tell(o) { o.type = 'sr-dev'; try { parent.postMessage(o, location.origin); } catch (e) {} }
      var WARPS = [['norn-inn-street', '銀鹿亭前'], ['norn-plaza', '広場'], ['silver-deer-1f', '銀鹿亭の中'], ['test-forest', '森'], ['test-dungeon', 'ダンジョン'], ['test-mystery', '返し忘れた灯り（試作）']];   // 推理（仮）：推理短編の仕組みの試し部屋（2026-11-29）
      var FIGHTS = Object.keys(SR.encounters).filter(function (k) { return k !== 'random'; });
      var noRandom = false, showPos = false;
      function sget() { var s = null; try { s = JSON.parse(SRS.getItem('sr-settings-v1')); } catch (e) {} return Object.assign({ se: 'mid', bgm: 'mid', amb: 'mid', render: 'paper', pixelRoom: false, time: 'night', deep: 'riffle', walk: '1', nookin: 'blur', chara: 'art', party: 'story' }, s || {}); }
      function sput(s) { try { SRS.setItem('sr-settings-v1', JSON.stringify(s)); } catch (e) {} try { parent.postMessage({ type: 'sr-settings' }, location.origin); } catch (e) {} }
      function sseg(key, opts) { var s = sget(); return '<div class="seg">' + opts.map(function (o) { return btn('data-dset="' + key + '" data-v="' + o[0] + '"', o[1], String(s[key]) === String(o[0])); }).join('') + '</div>'; }
      function btn(attrs, label, on) { return '<button class="btn mini' + (on ? ' on' : '') + '" data-nav ' + attrs + '>' + label + '</button>'; }
      function draw() {
        var era = SR.growth.era() || 1;
        document.getElementById('fdevBox').innerHTML =
          '<span>カメラ</span><div class="seg">' + btn('data-dcam', 'カメラの角度を調整する') + '</div>' +
          // 音量はふつうの設定と同じ値（同じ保存）。2026-11-23 作者「開発にも音量の調整を　普通の設定と同期するように」
          '<span>BGM</span>' + sseg('bgm', [['off', 'なし'], ['low', '小'], ['mid', '中'], ['high', '大']]) +
          '<span>効果音</span>' + sseg('se', [['off', 'なし'], ['low', '小'], ['mid', '中'], ['high', '大']]) +
          '<span>歩く速さ</span>' + sseg('walk', [['1', 'ふつう'], ['1.5', '速い'], ['2.5', 'とても速い']]) + // 開発者の窓だけ（2026-11-23 作者「移動速度の調整も開発のみできるように」）
          '<span>時間</span>' + sseg('time', [['day', '昼'], ['night', '夜']]) +
          '<span>表示</span>' + sseg('render', [['paper', '紙の舞台'], ['flat2d', '平面']]) +
          '<span>内装の絵柄</span>' + sseg('pixelRoom', [['false', '絵'], ['true', 'ドット']]) +
          '<span>キャラの絵柄</span>' + sseg('chara', [['pixel', 'ドット'], ['art', '元の絵']]) + // 2026-11-25 サニー「?chara=art つけなくても開発の設定でできるように」。変えると、いまの場所のまま読み直す
          '<span>仲間</span>' + sseg('party', [['story', '物語どおり'], ['all', '5人']]) + // 2026-11-25：物語ではまだナハトとヴォルトの2人。確かめ用に5人にもできる
          '<span>奥への演出</span>' + sseg('deep', [['riffle', 'めくる'], ['curtain', '幕'], ['map', '地図'], ['layers', '紙の層'], ['light', '光']]) + // 2026-11-23 作者「1・3・4どれか」：見くらべる
          '<span>入る演出</span>' + sseg('nookin', [['blur', 'ぼかす'], ['walk', 'くぐる'], ['doll', '人形の家'], ['fold', 'たたむ'], ['light', '光'], ['shelf', '本棚'], ['zoom', '前の']]) + // 2026-11-23 作者「全部試したい」：建物に入るときを見くらべる
          '<span>ワープ</span><div class="seg">' + WARPS.map(function (w) { return btn('data-dv="warp" data-v="' + w[0] + '"', w[1]); }).join('') + '</div>' +
          '<span>すぐ戦う</span><div class="seg">' + FIGHTS.map(function (k) { return btn('data-dv="fight" data-v="' + k + '"', SR.encounters[k].name); }).join('') + '</div>' +
          '<span>時期</span><div class="seg">' + [1, 2, 3].map(function (n) { return btn('data-dv="era" data-v="' + n + '"', SR.eraName[n], era === n); }).join('') + '</div>' +
          '<div class="note">連携技は「終盤」から出る（親密度とイベントで開いた仲間の分）</div>' +
          '<span>ランダムの戦闘</span><div class="seg">' + btn('data-dv="random" data-v="on"', 'あり', !noRandom) + btn('data-dv="random" data-v="off"', 'なし', noRandom) + '</div>' +
          '<span>見えている敵</span><div class="seg">' + btn('data-dv="revive"', '倒した敵を元に戻す') + '</div>' +
          '<span>お金</span><div class="seg">' + btn('data-dv="gold" data-v="1000"', '+1000') + btn('data-dv="gold" data-v="10000"', '+10000') + '</div>' +
          '<span>試しの出来事</span><div class="seg">' + btn('data-dv="retry"', '森の3か所をもう一度') + '</div>' +
          // 物語の時（2026-11-26 夜 サニー「違うタイミングでテストさせてよ」「（物語を最初に戻すボタンを）作って」）：ノルン導入の旗をその時までそろえる。押すと、いまの場所のまま読み直す
          '<span>物語の時</span><div class="seg">' + [['before', 'はじめ（物語の前）'], ['meal', '食事のあと'], ['alarm', '騒ぎ'], ['saved', '助けたあと'], ['asked', '話を聞く'], ['witness', '目撃を聞いた'], ['cloth', '布を見つけた'], ['solved', '謎を解いた'], ['chase', '追いかける'], ['road', '森の道'], ['trace', '跡を見つけた'], ['fought', '敵を退けた'], ['caught', '追いついた'], ['ended', '終わったあと']].map(function (s) { var now = null; try { now = parent.SR_STORY_AT ? parent.SR_STORY_AT() : null; } catch (e) { now = null; } return btn('data-dv="story" data-v="' + s[0] + '"', s[1], now === s[0]); }) /* いまの物語の時に印（2026-12-02） */.join('') + '</div>' +
          '<span>座標</span><div class="seg">' + btn('data-dv="pos" data-v="on"', '出す', showPos) + btn('data-dv="pos" data-v="off"', '出さない', !showPos) + '</div>' +
          '<span>戦闘の数字</span><div class="seg">' + btn('data-page="dev"', 'レベル・スキルの経験値・親密度を調整する') + '</div>' +
          '<span>記録</span><div class="seg">' + btn('data-dv="reset"', '冒険の記録をはじめからにする') + '</div>';
        if (nav && nav.refresh) nav.refresh();
      }
      pg.addEventListener('click', function (ev) {
        var ds = ev.target.closest('[data-dset]');
        if (ds) { var s = sget(), k = ds.getAttribute('data-dset'), dv = ds.getAttribute('data-v'); s[k] = k === 'pixelRoom' ? dv === 'true' : dv; sput(s); SR.sound.se('tick'); draw(); return; }
        if (ev.target.closest('[data-dcam]')) { SR.sound.se('tick'); try { parent.postMessage({ type: 'sr-open-camera' }, location.origin); } catch (e) {} return; }
        var b = ev.target.closest('[data-dv]'); if (!b) return;
        var a = b.getAttribute('data-dv'), v = b.getAttribute('data-v');
        SR.sound.se('tick');
        if (a === 'era') { SR.growth.setEra(+v); draw(); return; }
        if (a === 'gold') { SR.growth.setGold((SR.growth.data().gold || 0) + (+v)); draw(); return; }
        if (a === 'random') { noRandom = v === 'off'; tell({ action: 'random', off: noRandom }); draw(); return; }
        if (a === 'pos') { showPos = v === 'on'; tell({ action: 'pos', on: showPos }); draw(); return; }
        if (a === 'reset') { if (!confirm('冒険の記録（育ち・お金・技・親密度・旗・隊列・設定）を、はじめからにします。もどせません。いいですか？')) return; tell({ action: 'reset' }); return; }
        tell({ action: a, value: v });   // warp・fight・revive・retry はフィールドで
      });
      new MutationObserver(function () { if ($('title').getAttribute('data-page') === 'fdev') draw(); }).observe($('title'), { attributes: true, attributeFilter: ['data-page'] });
      document.addEventListener('keydown', function (e) { if (e.key === 'F2' && !e.repeat) { e.preventDefault(); goPage('fdev'); } }, true);
      document.addEventListener('keydown', function (e) {   // メニューの中で Tab・M を押すと閉じる（親の Tab と同じキーで開け閉め。2026-11-27 サニー「PCはタブでメニューとかでもいいんだよ」）
        if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === 'Tab' || ((e.key === 'm' || e.key === 'M') && !(e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)))) { e.preventDefault(); e.stopImmediatePropagation(); try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (er) {} }
      }, true);   // メニューの中でも F2 で開発者へ
      draw();
    })();
    var fitFieldMenu = function () {
      var g = document.querySelector('#pg-menu .rpgm'); if (!g || $('title').getAttribute('data-page') !== 'menu') return;
      g.style.zoom = 1; g.style.maxWidth = '1100px'; g.classList.add('fm-measure'); var body = g.parentElement, P2 = g.querySelector('.rpg-party'), S2 = g.querySelector('.rpg-side');
      var used = function (el) { var last = el && el.lastElementChild; if (last && last.classList.contains('hereph')) last = last.previousElementSibling; /* 絵はがきは空いた所に合わせて伸び縮みするので数えない（数えると、ほかの頁から戻った時に入口が小さくなった。779-812） */ if (!last) return 0; var r0 = el.getBoundingClientRect(), r1 = last.getBoundingClientRect(); return r1.bottom - r0.top; };   // 中身が使っている高さ（いちばん下の行の下まで）
      var h = Math.max(used(P2), used(S2)) + 8, w = g.offsetWidth; g.classList.remove('fm-measure');   // 測るあいだは行をのばさない
      if (!h || !w) return;
      var z = Math.max(1, Math.min(Math.floor(body.clientHeight * 0.97 / h * 100) / 100, Math.floor(body.clientWidth / 1100 * 100) / 100, 2));   // もとの幅（1100）を基準に、縦と横のうち先に足りなくなるほうに合わせる
      g.style.zoom = String(z); g.style.maxWidth = Math.floor(body.clientWidth / z) + 'px';   // 広げたあとで横もちょうど画面いっぱいになる幅
    };
    window.addEventListener('resize', fitFieldMenu);
    // メニューの中のページ送り：前のページの写しを1枚かぶせ、右下の角から紙がめくれて、裏の羊皮紙と影が走る（2026-11-27 昼の案1・provisional。前は rotateY で回すだけ）。戻るときは左下から
    document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch' && e.target.closest && e.target.closest('.rcmd, .mbody .btn, .mhead .btn') && navigator.vibrate && SR.fx.feel().buzz) { try { navigator.vibrate(8); } catch (er) {} } }, true);   // 札を押すと、ごく短くふるえる（Android だけ。iPhone のブラウザはふるえない。昼の案11）
    var leafPaper = new Image(); leafPaper.src = '../assets/ui/menu/paper.webp';
    var leafStop = null;
    var leafManual = false, leafCtl = null, leafQuiet = false;   // leafManual：次のめくりは指で動かす。leafQuiet：ページを黙って戻す（めくりも音も無し）
    var leafTurn = SR.leafTurn = function (oldId, newId, back) {   // SR.leafTurn：遊び方の本のページ送りからも使う
      if (leafStop) leafStop();
      var T = $('title'), oldPg = document.getElementById(oldId), newPg = document.getElementById(newId);
      if (!T || !oldPg || !newPg) return false;
      var nb = newPg.querySelector('.mbody'), ob = oldPg.querySelector('.mbody');
      if (!nb || !ob) return false;
      var tr = T.getBoundingClientRect(), br = nb.getBoundingClientRect();
      if (!br.width || !br.height) return false;
      var clone = oldPg.cloneNode(true);   // id はそのまま（ページごとの見た目の指定が効くように）。後ろに足すので getElementById は元を返す
      clone.classList.remove('pg-turn', 'pg-turn-back'); clone.classList.add('pg-leaf'); clone.setAttribute('aria-hidden', 'true');
      clone.style.cssText = 'display:flex;position:absolute;inset:0;z-index:40;pointer-events:none';
      var oc = oldPg.querySelectorAll('canvas'), cc = clone.querySelectorAll('canvas');
      for (var i = 0; i < cc.length; i++) { try { cc[i].getContext('2d').drawImage(oc[i], 0, 0); } catch (e) {} }   // 2Dの絵は写す（3Dの窓は写らないこともある）
      T.appendChild(clone);
      var head = clone.querySelector('.mhead'); if (head) head.style.visibility = 'hidden';   // 見出しの帯は新しいページのものを見せる
      var dpr = 1, cv = document.createElement('canvas');   // めくれた紙の裏と影はやわらかい絵なので、細かさは1倍で足りる（スマホの2〜3倍で描くと、影のぼかしが重い）
      cv.className = 'pg-leaf-fx'; cv.width = Math.round(tr.width * dpr); cv.height = Math.round(tr.height * dpr);
      cv.style.cssText = 'position:absolute;left:0;top:0;width:' + tr.width + 'px;height:' + tr.height + 'px;z-index:41;pointer-events:none';
      T.appendChild(cv);
      var g = cv.getContext('2d'); g.scale(dpr, dpr);
      var x0 = br.left - tr.left, y0 = br.top - tr.top, w = br.width, h = br.height, s = Math.min(h * 0.32, w * 0.28);
      var X = function (x) { return back ? 2 * x0 + w - x : x; };   // 戻るときは左右を入れかえて同じ計算
      var clipHalf = function (poly, a, b, keepLeft) {   // 線 a→b の片側だけ残す（凸の多角形）
        var out = [], side = function (p) { var v = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); return keepLeft ? v >= 0 : v <= 0; };
        for (var k = 0; k < poly.length; k++) { var P = poly[k], Q = poly[(k + 1) % poly.length], sp = side(P), sq = side(Q);
          if (sp) out.push(P);
          if (sp !== sq) { var d1 = (b[0] - a[0]) * (P[1] - a[1]) - (b[1] - a[1]) * (P[0] - a[0]), d2 = (b[0] - a[0]) * (Q[1] - a[1]) - (b[1] - a[1]) * (Q[0] - a[0]), u = d1 / (d1 - d2); out.push([P[0] + (Q[0] - P[0]) * u, P[1] + (Q[1] - P[1]) * u]); } }
        return out;
      };
      var reflect = function (p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, u = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L, fx = a[0] + dx * u, fy = a[1] + dy * u; return [2 * fx - p[0], 2 * fy - p[1]]; };
      var path = function (poly) { g.beginPath(); poly.forEach(function (p, k) { var x = X(p[0]); if (k) g.lineTo(x, p[1]); else g.moveTo(x, p[1]); }); g.closePath(); };
      var rect = [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
      var dur = window.SR_LEAF_DUR || 620, t0 = performance.now(), raf = 0, done = false;
      var stop = function () { if (done) return; done = true; cancelAnimationFrame(raf); clone.remove(); cv.remove(); if (leafStop === stop) leafStop = null; };
      leafStop = stop;
      var draw = function (e, t) {
        var xt = x0 + w + s - (w + 2.2 * s) * e, xb = xt - s;   // 折り目：下が先に進む（右下の角から持ち上がる）
        var A = [xt, y0], B = [xb, y0 + h];
        var leaf = clipHalf(rect, A, B, true), rest = clipHalf(rect, A, B, false);   // 左＝まだめくれていない紙、右＝めくれた所（新しいページが見える）
        var flap = rest.map(function (p) { return reflect(p, A, B); });
        // 前のページの写しは、まだめくれていない所だけ見せる
        clone.style.clipPath = leaf.length > 2 ? 'polygon(' + leaf.map(function (p) { return X(p[0]) + 'px ' + p[1] + 'px'; }).join(',') + ')' : 'polygon(0 0,0 0,0 0)';
        g.clearRect(0, 0, tr.width, tr.height);
        var nx = (B[1] - A[1]), ny = (A[0] - B[0]), nl = Math.hypot(nx, ny); nx /= nl; ny /= nl;   // 折り目から右（新しいページ）向き
        var mx = (A[0] + B[0]) / 2, my = (A[1] + B[1]) / 2, fade = t > .85 ? (1 - t) / .15 : 1;
        // 新しいページに落ちる、めくれた紙の影
        if (rest.length > 2) { g.save(); path(rest); g.clip();
          var sg = g.createLinearGradient(X(mx), my, X(mx + nx * 46), my + ny * 46); sg.addColorStop(0, 'rgba(60,36,10,' + (.42 * fade) + ')'); sg.addColorStop(1, 'rgba(60,36,10,0)');
          g.fillStyle = sg; g.fillRect(0, 0, tr.width, tr.height); g.restore(); }
        // めくれた紙の裏：羊皮紙＋丸みのかげ＋前のページへ落ちる影
        if (flap.length > 2) { g.save(); g.beginPath(); g.rect(0, y0 - 2, tr.width, h + 4); g.clip(); g.globalAlpha = fade;
          g.shadowColor = 'rgba(50,30,8,.45)'; g.shadowBlur = 18; g.shadowOffsetX = back ? 6 : -6; g.shadowOffsetY = 4;
          path(flap); g.fillStyle = '#ead6ae'; g.fill(); g.shadowColor = 'transparent';
          g.clip(); if (leafPaper.complete && leafPaper.naturalWidth) { g.globalAlpha = .55 * fade; g.drawImage(leafPaper, 0, 0, tr.width, tr.height); g.globalAlpha = fade; }
          var span = Math.max(40, w + s - (xt - x0));
          var fg = g.createLinearGradient(X(mx), my, X(mx - nx * span), my - ny * span);
          fg.addColorStop(0, 'rgba(255,250,236,.55)'); fg.addColorStop(.12, 'rgba(255,250,236,.15)'); fg.addColorStop(.45, 'rgba(120,84,40,.10)'); fg.addColorStop(1, 'rgba(90,60,24,.32)');
          g.fillStyle = fg; g.fillRect(0, 0, tr.width, tr.height);
          g.strokeStyle = 'rgba(110,78,36,.55)'; g.lineWidth = 1; path(flap); g.stroke(); g.restore(); }
      };
      var ease = function (t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; };   // ゆっくり持ち上がって、さっと送り、ゆっくり置く
      var frame = function (now) { var t = Math.min(1, (now - t0) / dur); draw(ease(t), t); if (t < 1) raf = requestAnimationFrame(frame); else stop(); };
      if (leafManual) { leafManual = false;   // 指でめくる（2026-11-29 サニー「メニューページ戻り方へん」）：めくれ具合を指が決める。離したら、残りをめくりきるか、もとへ戻す
        var cur = 0; draw(0, 0);
        leafCtl = {
          set: function (p) { cur = Math.max(0, Math.min(1, p)); draw(cur, cur * 0.8); },
          end: function (go, after) {
            var from = cur, to = go ? 1 : 0, d = Math.max(140, Math.abs(to - from) * dur * 0.8), ts = performance.now();
            var step = function (now) { var k = Math.min(1, (now - ts) / d), q = 1 - Math.pow(1 - k, 2), e = from + (to - from) * q; draw(e, go ? Math.max(e, 0.86 + 0.14 * k) : e * 0.8); if (k < 1) raf = requestAnimationFrame(step); else { stop(); if (after) after(); } };
            raf = requestAnimationFrame(step); leafCtl = null;
          }
        };
        return true;
      }
      raf = requestAnimationFrame(frame);
      return true;
    };
    // ページを移るたびに、本のページをめくるように出す（2026-11-22 作者「本をめくるみたいな演出を、メニューでも」）
    var lastPg = fpage;
    new MutationObserver(function () { var p = $('title').getAttribute('data-page'); if (p !== lastPg && leafQuiet) { lastPg = p; setTimeout(fitFieldMenu, 0); return; } if (p !== lastPg) { var back = p === 'menu' && lastPg !== 'menu', prevPg = lastPg; lastPg = p; var el = document.getElementById('pg-' + p); var reduce = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.body.classList.contains('calm-motion'); document.querySelectorAll('.mpage.pg-headin').forEach(function (m) { m.classList.remove('pg-headin'); }); if (el && !reduce) { void el.offsetWidth; el.classList.add('pg-headin'); }   /* 見出しのインクと飾りの光（案9・10） */ if (el && !reduce && leafTurn('pg-' + prevPg, 'pg-' + p, back)) { el.classList.remove('pg-turn', 'pg-turn-back'); } else if (el) { el.classList.remove('pg-turn', 'pg-turn-back'); void el.offsetWidth; el.classList.add(back ? 'pg-turn-back' : 'pg-turn'); }   /* 進む＝右から左へめくる、戻る＝左から右へ（2026-11-22 作者「戻るときと進む時でめくる方向を統一して」） */ try { parent.postMessage({ type: 'sr-field-page', page: p }, location.origin); } catch (e) {} }   /* 親（フィールド）がめくる音を鳴らす */ setTimeout(fitFieldMenu, 0); }).observe($('title'), { attributes: true, attributeFilter: ['data-page'] });
    setTimeout(fitFieldMenu, 0); setTimeout(fitFieldMenu, 300);
    (function () { // 送れる頁は、続きがある側の内側にうすい影（タッチでは送りのつまみが出ないので。2026-12-03）
      function mark(el) {   // 影は札の上に出したいので、頁の中の上と下に貼りつく薄い帯（sfade）を置く。頁を描き直すと消えるので、無ければ足す
        var up = el.scrollTop > 2, dn = el.scrollTop + el.clientHeight < el.scrollHeight - 2; el.classList.toggle('more-up', up); el.classList.toggle('more-dn', dn);
        el.style.setProperty('--st', el.scrollTop + 'px');   // 紙の四すみの飾り（::before）が送りといっしょに頁の途中へ動かないよう、送った分だけ下げる
        if (!(up || dn)) return;
        var g = parseFloat(getComputedStyle(el).rowGap) || 0; el.style.setProperty('--sfg', g + 'px');   // 頁が flex の時、帯の前後のすき間（gap）の分も打ち消す
        if (!el.firstElementChild || !el.firstElementChild.classList.contains('sfade')) { var t = document.createElement('i'); t.className = 'sfade up'; t.setAttribute('aria-hidden', 'true'); el.insertBefore(t, el.firstChild); }
        if (!el.lastElementChild || !el.lastElementChild.classList.contains('sfade')) { var d = document.createElement('i'); d.className = 'sfade dn'; d.setAttribute('aria-hidden', 'true'); el.appendChild(d); }
      }
      function all() { document.querySelectorAll('#title .mbody').forEach(function (el) { if (el.classList.contains('scroll')) mark(el); else el.classList.remove('more-up', 'more-dn'); }); }   // 送れなくなった頁（店を替えて短くなった等）は、残った影を消す（2026-12-04）
      document.addEventListener('scroll', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('scroll') && t.classList.contains('mbody')) mark(t); }, true);
      new MutationObserver(function () { setTimeout(all, 60); setTimeout(all, 600); }).observe($('title'), { attributes: true, attributeFilter: ['data-page'] });
      window.addEventListener('resize', function () { setTimeout(all, 60); });
      window.addEventListener('message', function () { setTimeout(all, 60); setTimeout(all, 600); });   // 店を開く（sr-shop）など、外から中身だけ描き変わった時も見直す。前の店の「下に続く」帯が残っていた（2026-12-04）
      document.addEventListener('click', function () { setTimeout(all, 60); }, true);
      setTimeout(all, 300);
    })();
    (function () { // パッシブの「付ける・外す」にカーソル（指・マウス・キー）を合わせると、コストの粒のどこが増える・減るかを先に見せる（2026-12-04）
      function prev() {
        var p = document.querySelector('#pg-book .pcpips'); if (!p) return;
        var pips = p.querySelectorAll('i'), used = p.querySelectorAll('i.on').length, i;
        for (i = 0; i < pips.length; i++) pips[i].classList.remove('pre', 'less');
        var b = document.querySelector('#pg-book [data-lo="tog"]:hover, #pg-book [data-lo="tog"].focus'); if (!b) return;
        var c = +b.getAttribute('data-cost') || 0;
        if (b.textContent === '外す') { for (i = Math.max(0, used - c); i < used; i++) pips[i].classList.add('less'); }
        else { for (i = used; i < Math.min(pips.length, used + c); i++) pips[i].classList.add('pre'); }
      }
      document.addEventListener('mouseover', prev); document.addEventListener('keydown', function () { setTimeout(prev, 0); }); document.addEventListener('click', function () { setTimeout(prev, 30); });
    })();
    function menuFocusOn(id) { var it = nav.items(), i = it.findIndex(function (e) { return e.id === id; }); if (i >= 0) { nav.idx = i; nav.paint(it); } } /* 会話の記録・本棚から戻った時は、選び位置をそのボタンへ（開くたび持ち物から、はふつうに開いた時だけ。2026-12-04 自動改善） */
    (function () { var q = new URLSearchParams(location.search).get('focus'); if (!q) return; var n = 0, touched = false, mv = nav.move, dr = nav.dir; nav.move = function () { touched = true; return mv.apply(nav, arguments); }; nav.dir = function () { touched = true; return dr.apply(nav, arguments); }; var iv = setInterval(function () { n++; if (!touched) menuFocusOn(q); if (n >= 12 || touched) { clearInterval(iv); nav.move = mv; nav.dir = dr; } }, 250); })(); /* 読みこみ中はメニューが描き直されるので、しばらく選び直す（動かした後はさわらない） */
    window.addEventListener('message', function (ev) { if (ev.origin !== location.origin || !ev.data || ev.data.type !== 'sr-menu-show') return; try { if (typeof drawMenu === 'function') drawMenu(); lastMode = null; nav.refresh(); if (ev.data.focus) menuFocusOn(ev.data.focus); /* 開くたび、カーソルは持ち物の札から（2026-11-30 サニー「メニュー開いたらまずアイテムのところにカーソルが合うように」） */ document.querySelectorAll('.pg-turn, .pg-turn-back').forEach(function (el) { el.classList.remove('pg-turn', 'pg-turn-back'); }); } catch (e) {} }); // 先に読んでおいたメニューを見せるとき：ページをめくる動きはさせず（あとから出て見えた。2026-11-26 夜 サニー「まだメニューがあとからでる」）、中身だけ最新の記録で描きなおす
    (function () { // 左のはしから右へなでると、紙をめくりもどしてメニューを閉じる（2026-11-26 夜 サニー「戻す時も左から右へスライド」）
      var sw = null;
      // 本物のスマホでは、横になでるとブラウザがスクロールとして指を取り上げ、pointerup が来なかった（2026-11-26 夜 サニー「なんか反応しない感じする」）。
      // touchstart / touchmove / touchend は取り上げられても届くので、こちらで見る。いちばん遠くまで動いた所で決める
      // 閉じるときも指を追う（2026-11-26 夜 サニー「開く時と同じように、指を追うようにしてほしい」）：横へ動き出したら、指の位置を親へ送る。離したら、閉じるかもどすかを親が決める
      var send = function (m) { try { parent.postMessage(m, location.origin); } catch (er) {} };
      // 右へなでたとき（2026-11-29 サニー「右へスライドすると閉じるのではなくひとつ戻るようにして欲しい」）：
      //   メニューの中のページ（ステータス・技の書など）にいるときは、ひとつ前のページへ戻る（ページが指について少し右へずれる）。いちばん上（開いた最初のページ）にいるときだけ、紙をめくりもどして閉じる
      var curPg = function () { return $('title').getAttribute('data-page'); };
      var pgEl = function () { return document.getElementById('pg-' + curPg()); };
      document.addEventListener('touchstart', function (e) { var t = e.touches[0]; if (e.touches.length !== 1 || (e.target.closest && e.target.closest('#tree3d, input'))) { sw = null; return; } /* どこから始めてもよい（サニー「右側でできていいよ」）。技の書の3Dツリーと入力の上は除く。たてのなでは閉じない */ sw = { x: t.clientX, y: t.clientY, on: false, lx: t.clientX, lt: e.timeStamp, vx: 0, back: curPg() !== fpage }; }, { capture: true, passive: true });
      document.addEventListener('touchmove', function (e) { if (!sw) return; var t = e.touches[0], dx = t.clientX - sw.x, dy = Math.abs(t.clientY - sw.y);
        if (!sw.on) { if (dy > 24 && dy > Math.abs(dx)) { sw = null; return; } if (dx > 44 && dx > dy * 1.6) sw.on = true; else return; } /* 動き出しを少しにぶく（2026-11-26 夜 サニー「もどるとき反応が良すぎる」） */
        sw.vx = (t.clientX - sw.lx) / Math.max(1, e.timeStamp - sw.lt); sw.lx = t.clientX; sw.lt = e.timeStamp;
        if (sw.back) {   // ひとつ戻る：動き出したら、すぐ前のページへ切りかえ、いまのページを左上から指でめくりもどす（めくれ具合＝指の動いた量）
          if (sw.chap || (!sw.started && curPg() === 'quest' && jAt !== 'toc')) { sw.chap = true; return; } /* 手記の章の中では、離した時に目次へ（紙はめくらない。779-790） */
          if (!sw.started) { sw.started = true; sw.from = curPg(); var pe = pgEl(), b = pe && pe.querySelector('[data-back]'); leafManual = true; if (b) b.click(); setTimeout(function () { leafManual = false; }, 0); }
          if (leafCtl) leafCtl.set((dx - 44) / Math.max(200, window.innerWidth * 0.7));
          return;
        }
        send({ type: 'sr-menu-curl', x: t.clientX, y: t.clientY }); }, { capture: true, passive: true });
      var backEnd = function (go, from) {   // 離した：めくりきる。少しだけなら、もとのページへ黙って戻す
        if (!leafCtl) return;
        leafCtl.end(go, go ? null : function () { leafQuiet = true; goPage(from); setTimeout(function () { leafQuiet = false; }, 0); });
      };
      document.addEventListener('touchend', function () { if (sw && sw.on) { if (sw.chap) { if (sw.lx - sw.x > 110 + 44 || sw.vx > 0.45) { SR.sound.se('back'); jGo('toc'); } } else if (sw.back) backEnd(sw.lx - sw.x > 110 + 44 || sw.vx > 0.45, sw.from); else send({ type: 'sr-menu-curl-end', x: sw.lx, vx: sw.vx }); } sw = null; }, { capture: true, passive: true });
      var swCancel = function () { if (sw && sw.on) { if (sw.chap) { /* 何もしない */ } else if (sw.back) backEnd(false, sw.from); else send({ type: 'sr-menu-curl-end', x: sw.lx, vx: 0, cancel: true }); } sw = null; };
      document.addEventListener('touchcancel', swCancel, { capture: true, passive: true });
      // 指をのせたまま画面を切りかえた・ほかのアプリへ移った：touchend が来ないので、めくりかけの紙をもとへ戻す（2026-11-29 プロデュース室 案4「途中の指操作を確実に中断」）
      window.addEventListener('blur', swCancel); window.addEventListener('pagehide', swCancel); document.addEventListener('visibilitychange', function () { if (document.hidden) swCancel(); });
    })();
    $('title').addEventListener('click', function (ev) { if (!ev.target.closest('#pg-' + fpage + ' [data-back]')) return; ev.stopImmediatePropagation(); ev.preventDefault(); try { parent.postMessage({ type: 'sr-battle-close' }, location.origin); } catch (e) {} }, true);
  }
  else if (FIELD) { var fe = FP.get('enc'); if (fe && SR.encounters[fe]) pick.enc = fe; start(); }
  if (FIELD) try { parent.postMessage({ type: 'sr-field-ready' }, location.origin); } catch (e) {}   // 切りかえ終わり：親はここで画面を見せる（タイトルが一瞬見えないように。2026-11-22 作者「メニューを開くと一瞬タイトルが出る」）
})();
// 2026-11-22 サニー：PCだとダメージ表示などの文字が小さい。画面の大きさ（戦闘画面の --u と同じ決め方）に合わせて、文字の倍率 --fs を決める。
// スマホ横（--u が7.4pxほど）を1倍として、大きな画面ほど大きく（最大1.9倍）。
(function () {
  function fsUpd() {
    var b = document.getElementById('battle'); if (!b) return;
    var u = Math.min(window.innerWidth * 0.01, window.innerHeight * 0.019);
    b.style.setProperty('--fs', Math.max(1, Math.min(1.9, u / 7.4)).toFixed(3));
  }
  window.addEventListener('resize', fsUpd); fsUpd();
})();
