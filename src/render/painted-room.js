// @ts-check
// 1枚絵の部屋（2026-12-19 サニー「こういう技術も大切だよね」「9が一番好き 銀鹿亭でお願い！」）。
// プレステ時代の作り方：決まったカメラから見た1枚の絵を敷き、その上をキャラが歩く。床と家具は「見えない形」として残し、奥行きだけを書く。
// 絵の中の家具の後ろに回れば、ちゃんとかくれる。地図の stage.painted に、絵（昼・夜）とカメラ（eye・look・fov・aspect）を書く。
// 影わたりのやり方で焼いた部屋（tools/bake-room.mjs）は、奥行きの絵（stage.painted.depth）も持つ。その時は、見えない家具の形のかわりに奥行きの絵を書く（1ドットごとに正しくかくれる）。
// 下絵は tools/capture-room.html で撮る（同じカメラなので、床も家具もぴったり合う）。
import * as THREE from '../vendor/three/three.module.js';

const cl = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) => Math.max(a, Math.min(b, x));

/**
 * 絵のどこを画面に映すか（絵の左上を 0,0・右下を 1,1 とした窓）。人を真ん中に追い、絵のはしで止まる
 * @param {{ screen:number, paint:number, zoom:number, u:number, v:number, top?:number }} o top：映さない上のはし（天井の暗がり）。screen・paint：横÷縦。zoom：絵の高さのどれだけを映すか。u・v：追う人の場所
 */
export function paintedWindow({ screen, paint, zoom, u, v, top = 0 }) {
  let h = cl(zoom, 0.2, 1), w = h * screen / paint;
  if (w > 1) { h /= w; w = 1; } // 横に長い画面：絵の横はばいっぱいまで
  return { x: cl(u - w / 2, 0, 1 - w), y: cl(v - h / 2, Math.min(top, 1 - h), 1 - h), w, h };
}

/** 絵の用意。mask：材料ごとの「奥行きだけを書く」材料 @param {any} loader */
export function createPaintedRoom(loader) {
  const plain = new Map(), bg = new THREE.Scene(), bgMat = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, toneMapped: false, fog: false }), bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
  bgMesh.frustumCulled = false; bg.add(bgMesh);
  const depMat = new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, depthWrite: true, toneMapped: false, uniforms: { map: { value: null }, dep: { value: null }, proj: { value: new THREE.Vector2() } }, // 絵の色と、絵の1ドットごとの遠さをいっしょに書く
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D map, dep; uniform vec2 proj; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv); vec2 d = texture2D(dep, vUv).rg; float z = (d.r * 65280.0 + d.g * 255.0) / 65535.0 * 32.0 + 0.03; gl_FragDepth = clamp((-proj.x * z + proj.y) / z * 0.5 + 0.5, 0.0, 1.0);\n#include <colorspace_fragment>\n}' });
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(18,8,4,.62)'); r.addColorStop(0.55, 'rgba(18,8,4,.4)'); r.addColorStop(1, 'rgba(18,8,4,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), shadowGeo = new THREE.PlaneGeometry(1.15, 0.62).rotateX(-Math.PI / 2);
  const maskOf = (/** @type {any} */ m) => {
    const cut = m.map && (m.alphaTest > 0 || m.transparent), k = `${cut ? m.map.uuid : ''}|${m.side}`;
    let q = plain.get(k); if (!q) { q = new THREE.MeshBasicMaterial({ map: cut ? m.map : null, alphaTest: cut ? Math.max(0.35, m.alphaTest) : 0, side: m.side, colorWrite: false, fog: false, toneMapped: false }); plain.set(k, q); }
    return q;
  };
  /** @type {{ tex:any, view:any, masks:{o:any, real:any, mask:any}[], hides:any[], depth:any, live:Set<any>, shadows:any[], root:any }|null} */ let on = null;
  const camP = new THREE.Vector3(), camL = new THREE.Vector3(), T = new THREE.Vector3();
  const isGlow = (/** @type {any} */ o) => o.isSprite;
  /** 見えない形の材料を着せる・元にもどす */
  const wear = (/** @type {boolean} */ yes) => { if (on) for (const q of on.masks) if (yes) { if (q.o.material !== q.mask) { q.real = q.o.material; q.o.material = q.mask; } } else q.o.material = q.real; };
  return {
    active: () => !!on, wear,
    /** 地図を開いた後に1回。people：人と椅子（いつも本物を描く）、flames：火（いつも本物を描く） @param {any} map @param {any} root @param {boolean} day @param {any[]} people @param {any[]} flames */
    async open(map, root, day, people, flames) {
      this.close(); const cfg = map?.stage?.painted; if (!cfg) return false;
      const src = (day && cfg.day) || cfg.night || cfg.day; let tex = null;
      let depth = null; try { [tex, depth] = await Promise.all([loader.loadAsync(src), cfg.depth ? loader.loadAsync(cfg.depth) : null]); } catch { return false; } // 絵が読めない時は、これまでの立体の部屋のまま
      tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      if (depth) { depth.colorSpace = THREE.NoColorSpace; depth.generateMipmaps = false; depth.minFilter = depth.magFilter = THREE.NearestFilter; }
      const live = new Set(); for (const p of [...people, ...flames]) p?.traverse?.((/** @type {any} */ o) => live.add(o));
      const masks = /** @type {any[]} */ ([]), hides = /** @type {any[]} */ ([]);
      root.traverse((/** @type {any} */ o) => {
        if (live.has(o) || isGlow(o) || !o.isMesh || !o.material) return;
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        if (depth) hides.push(o); else if (ms.every((/** @type {any} */ m) => m.depthWrite !== false && m.blending !== THREE.AdditiveBlending)) masks.push({ o, real: o.material, mask: Array.isArray(o.material) ? ms.map(maskOf) : maskOf(ms[0]) }); else hides.push(o);
      });
      on = { tex, depth, view: cfg.view, masks, hides, live, shadows: [], root }; bgMesh.material = depth ? depMat : bgMat; if (depth) { depMat.uniforms.map.value = tex; depMat.uniforms.dep.value = depth; } else { bgMat.map = tex; bgMat.needsUpdate = true; } return true;
    },
    close() { if (!on) return; on.tex.dispose(); on.depth?.dispose(); depMat.uniforms.map.value = depMat.uniforms.dep.value = null; for (const s of on.shadows) s.removeFromParent(); for (const q of plain.values()) q.dispose(); plain.clear(); bgMat.map = null; on = null; },
    /** カメラを決まった所へ。at：追う人の胸のあたり（世界の場所） @param {any} camera @param {number} screen @param {any} at @param {number} zoom @param {number} px 画面の横のドット数（窓をドットにそろえて、絵がにじまないように） */
    aim(camera, screen, at, zoom, px) {
      if (!on) return; const v = on.view, paint = v.aspect || 16 / 9;
      camera.position.copy(camP.fromArray(v.eye)); camera.lookAt(camL.fromArray(v.look)); camera.fov = v.fov; camera.aspect = paint; camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      T.copy(at).project(camera); const w = paintedWindow({ screen, paint, zoom: v.zoom || zoom, u: (T.x + 1) / 2, v: (1 - T.y) / 2, top: v.top || 0 }), FH = 1000, FW = FH * paint, step = w.w / Math.max(1, px);
      w.x = Math.round(w.x / step) * step; const sy = step * paint; w.y = Math.round(w.y / sy) * sy;
      camera.setViewOffset(FW, FH, w.x * FW, w.y * FH, w.w * FW, w.h * FH);
      const uv = bgMesh.geometry.attributes.uv, a = w.x, b = w.x + w.w, t = 1 - w.y, u = 1 - w.y - w.h; uv.setXY(0, a, t); uv.setXY(1, b, t); uv.setXY(2, a, u); uv.setXY(3, b, u); uv.needsUpdate = true;
    },
    release(/** @type {any} */ camera, /** @type {number} */ screen) { if (camera.view?.enabled) { camera.clearViewOffset(); camera.aspect = screen; } },
    /** 絵 → 見えない形 → 人 の順に描く @param {any} renderer @param {any} scene @param {any} camera @param {any} flatCam @param {{x:number,y:number,z:number,s?:number,on?:boolean}[]} feet */
    draw(renderer, scene, camera, flatCam, feet) {
      if (!on) return;
      for (let i = 0; i < Math.max(feet.length, on.shadows.length); i++) { let s = on.shadows[i]; const f = feet[i]; if (!s) { s = new THREE.Mesh(shadowGeo, shadowMat); s.renderOrder = -1; on.root.add(s); on.shadows.push(s); } s.visible = !!f && f.on !== false; if (f) { s.position.set(f.x, f.y + 0.03, f.z); s.scale.setScalar(f.s ?? 1); } }
      const back = scene.background, seen = on.hides.map((o) => o.visible);
      wear(true); for (const o of on.hides) o.visible = false;
      scene.background = null; if (on.depth) depMat.uniforms.proj.value.set(camera.projectionMatrix.elements[10], camera.projectionMatrix.elements[14]);
      renderer.render(bg, flatCam); if (!on.depth) renderer.clearDepth();
      try { renderer.render(scene, camera); } finally { wear(false); on.hides.forEach((o, i) => { o.visible = seen[i]; }); scene.background = back; }
    },
  };
}
