// @ts-check
// キーボードとタッチの十字ボタンを、入力の意図（InputState）へつなぐ。

const KEY_DIR = /** @type {Record<string,string>} */ ({
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
});

/** @param {import('../core/input.js').InputState} input */
export function bindKeyboard(input) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Shift') { input.run = true; return; } // 走る（押している間）
    if ((e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') && !e.repeat) { e.preventDefault(); input.pressAction(); return; } // 調べる
    const dir = KEY_DIR[e.code];
    if (!dir) return;
    e.preventDefault();
    if (!e.repeat) input.press(dir);
  });
  window.addEventListener('keyup', (e) => { if (e.key === 'Shift') input.run = false; const dir = KEY_DIR[e.code]; if (dir) input.release(dir); });
  // 別ウィンドウへ移ったら押しっぱなしを解除する（旧 input.js の考え方）
  window.addEventListener('blur', () => { input.releaseAll(); input.clearQueue(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { input.releaseAll(); input.clearQueue(); } });
}

/**
 * 十字ボタン（data-dir を持つボタン）。指を置いている間は押しっぱなし。
 * @param {HTMLElement} pad
 * @param {import('../core/input.js').InputState} input
 */
export function bindTouchpad(pad, input) {
  /** @type {Map<number, string>} */
  const active = new Map();
  const dirAt = (/** @type {number} */ x, /** @type {number} */ y) => {
    const el = /** @type {HTMLElement|null} */ (document.elementFromPoint(x, y)?.closest('[data-dir]') ?? null);
    return el && pad.contains(el) ? el.dataset.dir ?? null : null;
  };
  const set = (/** @type {number} */ id, /** @type {string|null} */ dir) => {
    const prev = active.get(id) ?? null;
    if (prev === dir) return;
    if (prev) { input.release(prev); pad.querySelector(`[data-dir="${prev}"]`)?.classList.remove('on'); }
    if (dir) { active.set(id, dir); input.press(dir); pad.querySelector(`[data-dir="${dir}"]`)?.classList.add('on'); }
    else active.delete(id);
  };
  pad.addEventListener('pointerdown', (e) => {
    const dir = dirAt(e.clientX, e.clientY);
    if (!dir) return;
    e.preventDefault();
    set(e.pointerId, dir);
    try { pad.setPointerCapture(e.pointerId); } catch { /* 捕まえられなくても歩ける（pointerup/cancel で離す） */ }
  });
  // 指をすべらせて別の方向へ移れる
  pad.addEventListener('pointermove', (e) => { if (active.has(e.pointerId)) set(e.pointerId, dirAt(e.clientX, e.clientY) ?? active.get(e.pointerId) ?? null); });
  const end = (/** @type {PointerEvent} */ e) => set(e.pointerId, null);
  pad.addEventListener('pointerup', end);
  pad.addEventListener('pointercancel', end);
  pad.addEventListener('lostpointercapture', end);
  pad.addEventListener('contextmenu', (e) => e.preventDefault());
}

/**
 * 浮くスティック：画面（舞台）の左半分のどこをさわっても、そこがまん中になって歩ける（スマホ・タッチだけ）。
 * 指をずらした向き（いちばん大きく動いた軸）へ歩き、指を離すと止まる。十字ボタンはそのまま使える。
 * @param {HTMLElement[]} areas さわれる所（舞台のキャンバス）
 * @param {HTMLElement} pad 十字ボタン（向きの光り方をそろえる）
 * @param {HTMLElement} ring 浮くスティックの見た目
 * @param {import('../core/input.js').InputState} input
 * @param {() => boolean} [blocked] 会話中などで使わないとき true
 */
export function bindFloatStick(areas, pad, ring, input, blocked = () => false) {
  const DEAD = 14, MAX = 44; // 動かしはじめの遊び・つまみの動く半径（px）
  /** @type {{id:number, x:number, y:number, dir:string|null}|null} */
  let cur = null;
  const knob = /** @type {HTMLElement|null} */ (ring.firstElementChild);
  const light = (/** @type {string|null} */ d, /** @type {boolean} */ on) => { if (d) pad.querySelector(`[data-dir="${d}"]`)?.classList.toggle('on', on); };
  const setDir = (/** @type {string|null} */ dir) => {
    if (!cur || cur.dir === dir) return;
    if (cur.dir) { input.release(cur.dir); light(cur.dir, false); }
    cur.dir = dir; if (dir) { input.press(dir); light(dir, true); }
  };
  const down = (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'mouse' || cur || blocked() || e.clientX > window.innerWidth / 2) return;
    e.preventDefault();
    cur = { id: e.pointerId, x: e.clientX, y: e.clientY, dir: null };
    ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px'; ring.hidden = false;
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
    try { /** @type {HTMLElement} */ (e.currentTarget).setPointerCapture(e.pointerId); } catch { /* 捕まえられなくても pointerup で離す */ }
  };
  const move = (/** @type {PointerEvent} */ e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const dx = e.clientX - cur.x, dy = e.clientY - cur.y, len = Math.hypot(dx, dy);
    const k = len > MAX ? MAX / len : 1;
    if (knob) knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`;
    setDir(len < DEAD ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };
  const up = (/** @type {PointerEvent} */ e) => { if (!cur || e.pointerId !== cur.id) return; setDir(null); cur = null; ring.hidden = true; };
  for (const a of areas) {
    a.addEventListener('pointerdown', down); a.addEventListener('pointermove', move);
    a.addEventListener('pointerup', up); a.addEventListener('pointercancel', up); a.addEventListener('lostpointercapture', up);
  }
  // 会話が始まったら止める（押しっぱなしにしない）
  return () => { if (cur) { setDir(null); cur = null; ring.hidden = true; } };
}

/**
 * スマホの指の操作（2026-11-26 夜 サニー「UIを基本なしにしたい、動かしている間は何もなし」「一回タップで調べる決定」「左2回タップしてドラッグで走る」「2回タップはなしで」「右からスライドしたらその指に沿って紙をめくる感じ」）。
 * - 画面の右側を1回タップ：調べる・話す・決定（2026-11-29 サニー「右側をタップして調べる話す」）。左半分は歩くための場所なので、左のタップでは調べない。会話中はどこをタップしても次へ
 * - 画面の右下のすみから指を動かす：紙の角が指についてめくれ、半分くらいまでめくって離すとメニュー（途中でもどすと閉じる）
 * - 画面の左半分をドラッグ：さわった所がまん中の見えないスティックで歩く
 * - 左半分を1回タップして、すぐもう一度さわってドラッグ：走る
 * - 画面の上のはしから下へなでる：全画面をやめる
 * @param {HTMLElement[]} areas
 * @param {import('../core/input.js').InputState} input
 * @param {{ onTap: (x: number, y: number) => void, onSwipeDown?: () => void, onPage?: (x: number, y: number) => void, onPageEnd?: (open: boolean) => void, inMessage: () => boolean, blocked: () => boolean, pad?: HTMLElement|null, stick?: HTMLElement|null }} cb
 */
export function bindTouchGestures(areas, input, cb) {
  const DEAD = 14, TAP_MS = 280, TAP_MOVE = 10, RUN_MS = 320, EDGE = 44;
  /** @type {{id:number, x:number, y:number, t:number, left:boolean, run:boolean, dir:string|null, moved:boolean, page:boolean, p:number, lastX:number, lastT:number, vx:number}|null} */
  let cur = null, lastTap = { t: -1e9, left: false };
  // うっすら見えるスティック（2026-11-30 サニー「見えないけれど触る時だけうっすら見えるように」）：左半分で歩くために触っているあいだだけ、触った所に輪、指の方へつまみ。離すと消える
  const stick = cb.stick || null, knob = /** @type {HTMLElement|null} */ (stick?.firstElementChild || null), STICK_MAX = 34;
  const stickShow = (/** @type {number} */ x, /** @type {number} */ y) => { if (!stick) return; stick.hidden = false; stick.style.left = x + 'px'; stick.style.top = y + 'px'; if (knob) knob.style.transform = 'translate(-50%, -50%)'; stick.classList.add('on'); };
  const stickHide = () => { stick?.classList.remove('on', 'run'); };
  const light = (/** @type {string|null} */ d, /** @type {boolean} */ on) => { if (d && cb.pad) cb.pad.querySelector(`[data-dir="${d}"]`)?.classList.toggle('on', on); };
  const setDir = (/** @type {string|null} */ dir) => {
    if (!cur || cur.dir === dir) return;
    if (cur.dir) { input.release(cur.dir); light(cur.dir, false); }
    cur.dir = dir; if (dir) { input.press(dir); light(dir, true); }
  };
  const down = (/** @type {PointerEvent} */ e) => {
    if (e.pointerType === 'mouse' || cur || cb.blocked()) return;
    e.preventDefault();
    const now = performance.now(), left = e.clientX < window.innerWidth / 2;
    const page = !!cb.onPage && e.clientX > window.innerWidth - Math.max(90, window.innerWidth * 0.25) && e.clientY > window.innerHeight - Math.max(90, window.innerHeight * 0.4) && !cb.inMessage(); // 右下のすみ：紙の角をめくる（2026-11-26 夜 サニー「右下の端から紙が角からめくれる感じ」）。さわっただけならタップ
    cur = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, left, run: left && lastTap.left && now - lastTap.t < RUN_MS, dir: null, moved: false, page, p: 0, lastX: e.clientX, lastT: now, vx: 0 };
    if (left && !page && !cb.inMessage() && e.clientY >= 48) stickShow(e.clientX, e.clientY);
    try { /** @type {HTMLElement} */ (e.currentTarget).setPointerCapture(e.pointerId); } catch { /* pointerup で離す */ }
  };
  const move = (/** @type {PointerEvent} */ e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const dx = e.clientX - cur.x, dy = e.clientY - cur.y, len = Math.hypot(dx, dy);
    if (len > TAP_MOVE) cur.moved = true;
    if (cur.page) { // 紙は指についてくる：右のはしからの距離＝めくれた量
      const now = performance.now(); cur.vx = (e.clientX - cur.lastX) / Math.max(1, now - cur.lastT); cur.lastX = e.clientX; cur.lastT = now;
      if (!cur.moved) return; cur.p = Math.max(0, Math.min(1, (window.innerWidth - e.clientX) / window.innerWidth)); cb.onPage?.(e.clientX, e.clientY); return;
    }
    if (!cur.left || cb.inMessage() || cur.y < 48) return; // 右半分のドラッグ・会話中・上のはしからのなでは歩かない
    input.run = cur.run;
    if (knob && stick?.classList.contains('on')) { const k = len > STICK_MAX ? STICK_MAX / len : 1; knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`; stick.classList.toggle('run', cur.run); } // 走るときは、つまみが金色
    setDir(len < DEAD ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };
  const up = (/** @type {PointerEvent} */ e) => {
    if (!cur || e.pointerId !== cur.id) return;
    const tap = !cur.moved && performance.now() - cur.t < TAP_MS, left = cur.left, page = cur.page, p = cur.p, vx = cur.vx;
    const fromTop = cur.y < 48 && e.clientY - cur.y > 90;
    setDir(null); input.run = false; cur = null; stickHide();
    if (page && !tap) { cb.onPageEnd?.(p > 0.4 || (p > 0.12 && vx < -0.5)); return; } // 半分くらいまで、または勢いよくめくったら開く
    if (fromTop && cb.onSwipeDown) { cb.onSwipeDown(); return; }
    if (!tap) return;
    lastTap = { t: performance.now(), left };
    if (left && !cb.inMessage()) return; // 左半分のタップは調べない（走るための1回目のタップにもなる）
    cb.onTap(e.clientX, e.clientY);
  };
  const cancel = (/** @type {PointerEvent} */ e) => { if (!cur || e.pointerId !== cur.id) return; if (cur.page) cb.onPageEnd?.(false); setDir(null); input.run = false; cur = null; stickHide(); };
  for (const a of areas) {
    a.addEventListener('pointerdown', down); a.addEventListener('pointermove', move);
    a.addEventListener('pointerup', up); a.addEventListener('pointercancel', cancel); a.addEventListener('lostpointercapture', cancel);
  }
}

// ゲームパッド（2026-11-30 自動改善）：ブラウザの Gamepad API（標準の並び mapping "standard"）を毎フレーム読み、キーボードのキーとして流す。
// キーとして流すので、フィールド・手帳・本・本棚・メニューは、それぞれのキー操作のまま動く（同じ決まりを二か所に書かない）。
// 並び：A=Enter（調べる・決める）、B=Esc（閉じる）、X=Shift（押している間 走る）、Y=N（手帳）、
// 　　　LB=L（会話の記録）、Back/Select=V（地図。2026-11-30 サニー「セレクトボタンでマップにしよう」。本棚はメニューの中のボタンと B キーで）、Start=Tab（メニュー）、十字・左スティック=矢印（押しっぱなしで くり返し）。
// メニューと戦闘は別のページ（iframe）で、そちらが自分でパッドを読む（battle/js/ui.js）。開いている間は、こちらは何も流さない（二重に効かせない。メニューの Start＝閉じるも向こうが受ける。2026-11-30）。
export const PAD_KEYS = /** @type {Record<number,{key:string,code:string}>} */ ({
  0: { key: 'Enter', code: 'Enter' }, 1: { key: 'Escape', code: 'Escape' }, 2: { key: 'Shift', code: 'ShiftLeft' }, 3: { key: 'n', code: 'KeyN' },
  4: { key: 'l', code: 'KeyL' }, 8: { key: 'v', code: 'KeyV' }, 9: { key: 'Tab', code: 'Tab' },
  12: { key: 'ArrowUp', code: 'ArrowUp' }, 13: { key: 'ArrowDown', code: 'ArrowDown' }, 14: { key: 'ArrowLeft', code: 'ArrowLeft' }, 15: { key: 'ArrowRight', code: 'ArrowRight' },
});
const STICK = /** @type {Record<string,number>} */ ({ ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 });

/**
 * 一つのパッドの今の押し具合から、押されている「ボタン番号」の集まりを出す（左スティックは十字と同じ番号に）。
 * @param {{ buttons: ArrayLike<{pressed:boolean}>, axes: ArrayLike<number> }} gp
 */
export function padPressed(gp, dead = 0.5) {
  const on = new Set();
  for (const n of Object.keys(PAD_KEYS).map(Number)) if (gp.buttons[n]?.pressed) on.add(n);
  const x = gp.axes[0] ?? 0, y = gp.axes[1] ?? 0;
  if (Math.max(Math.abs(x), Math.abs(y)) >= dead) { // 斜めは強い方だけ（歩くのは四方向）
    if (Math.abs(x) > Math.abs(y)) on.add(x > 0 ? STICK.ArrowRight : STICK.ArrowLeft); else on.add(y > 0 ? STICK.ArrowDown : STICK.ArrowUp);
  }
  return on;
}

/** @param {{ getPads?: () => any[], send?: (type: string, k: {key:string,code:string}, repeat: boolean) => void, inner?: () => boolean }} [o] */
export function bindGamepad(o = {}) {
  const getPads = o.getPads ?? (() => (navigator.getGamepads ? [...navigator.getGamepads()] : []));
  const send = o.send ?? ((type, k, repeat) => { const ev = new KeyboardEvent(type, { key: k.key, code: k.code, repeat, bubbles: true, cancelable: true }); /** @type {any} */ (ev).srPad = true; (document.activeElement || document.body).dispatchEvent(ev); }); // srPad：パッドから来たキー（メニューを紙をめくって開くため。2026-11-30）
  const inner = o.inner ?? (() => typeof document !== "undefined" && (!!document.querySelector("#battle-overlay") || document.activeElement?.tagName === "IFRAME"));
  /** @type {Map<number, number>} 押しているボタン → 次にくり返す時刻 */ const held = new Map();
  let raf = 0;
  const step = (/** @type {number} */ t) => {
    const on = new Set(); let any = false;
    for (const gp of getPads()) if (gp && gp.connected !== false) { any = true; for (const n of padPressed(gp)) on.add(n); }
    if (inner()) on.clear(); // 別ページが読むボタンは流さない（押しっぱなしだった分は下で keyup）
    for (const n of on) {
      const k = PAD_KEYS[n];
      if (!held.has(n)) { send('keydown', k, false); held.set(n, t + 400); }
      else if (n >= 12 && t >= /** @type {number} */ (held.get(n))) { send('keydown', k, true); held.set(n, t + 120); } // 矢印だけ くり返す（メニューの上下）
    }
    for (const n of [...held.keys()]) if (!on.has(n)) { send('keyup', PAD_KEYS[n], false); held.delete(n); }
    raf = any || held.size ? requestAnimationFrame(step) : 0;
  };
  const start = () => { if (!raf) raf = requestAnimationFrame(step); };
  window.addEventListener('gamepadconnected', () => { start(); padToast('コントローラーをつなぎました（A 調べる・Start メニュー・Select 地図）'); });
  window.addEventListener('gamepaddisconnected', () => padToast('コントローラーが外れました'));
  if (getPads().some(Boolean)) start();
  return { step, start };
}

/**
 * つないでいるゲームパッドを、短くふるわせる（2026-11-30 自動改善：敵に出会ったとき）。
 * ふるえる仕組み（vibrationActuator）の無いパッド・ブラウザでは何もしない。パッドを触っていない人（キーボード・スマホ）にはふるえない。
 * @param {{ duration?: number, strong?: number, weak?: number }} [o] @param {() => any[]} [getPads]
 */
export function rumble(o = {}, getPads = () => (typeof navigator !== 'undefined' && navigator.getGamepads ? [...navigator.getGamepads()] : [])) {
  let n = 0;
  for (const gp of getPads()) {
    const act = gp?.vibrationActuator; if (!act?.playEffect) continue;
    try { const p = act.playEffect('dual-rumble', { startDelay: 0, duration: o.duration ?? 180, strongMagnitude: o.strong ?? 0.5, weakMagnitude: o.weak ?? 0.7 }); p?.catch?.(() => {}); n++; } catch { /* ふるえなくてもよい */ }
  }
  return n;
}

/** つないだ・外れたを、画面の上に少しだけ出す（2026-11-30 自動改善。ブラウザはボタンを一度押すまで「つないだ」を知らせない） @param {string} text */
export function padToast(text, ms = 2800) {
  if (typeof document === "undefined") return;
  let el = document.getElementById("pad-toast");
  if (!el) { el = document.createElement("div"); el.id = "pad-toast"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite"); document.body.append(el); }
  el.textContent = text; el.classList.add("on");
  clearTimeout(/** @type {any} */ (el).dataset.t); /** @type {any} */ (el).dataset.t = String(setTimeout(() => el?.classList.remove("on"), ms));
}
