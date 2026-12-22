/* ============================================================
   完美人生：一号公寓 — 里世界 3D 生成器
   十层纵向公寓：每层左右主房、走廊、楼梯井、门牌、家具、血迹与符纸
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：942 行 · 分区 6 · 小节 1 · 函数 28
   ── 分区 ──────────────────────────────────────────────────────
   全局贴图与共享材质 35 · 几何小工具 84 · 楼层结构：墙、地板、门、楼梯、闸门 149 · 闸门（3D 可视化） 277 · 逐层装修 313 · 生成整套公寓 591
   ── 小节 ──────────────────────────────────────────────────────
   本地家具 99
   ── 函数 ──────────────────────────────────────────────────────
   wallMat 54 · fb 86 · lg 91 · floorAt 92 · stainWall 93 · talismanOn 94 · paperDoll 95 · signAt 96 · glowAt 97
   mkTV 100 · mkSofa 108 · mkTable 115 · mkChair 119 · mkBed 120 · mkCabinet 127 · mkCandle 130 · mkDoll 134
   mkPlush 137 · mkBoxes 142 · mkShelf 143 · buildShell 151 · fillTinyPlate 252 · buildStairFlight 257
   buildGateVisual 279 · gateIsOpen 304 · makeEye 315 · decorateFloor 317 · fillBench 588
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData, T = window.THREE, K = window.Game3DKit;
  if (!D || !T || !K) { console.error('3D 公寓生成器：缺少 Three.js 或 Game3DKit'); return; }
  const { lam, bas, phong, lamTrans, box, cyl, sph, plane, floorPlane, canvasTex, floorMat, hash, mulberry, signMesh, glowSprite, makeMarker, makePerson, buildInteractMarkers, buildEchoMarkers } = K;
  const S = K.APT_S, FH = K.APT_H, EH = K.APT_EYE;
  const X = px => (px - 640) * S, Z = ly => (ly - 300) * S, M = px => px * S;
  const baseOf = f => (f - 1) * FH;

  // 每层墙面/地面配色
  const WALLS = { 10: 0x5b4a3c, 9: 0x57473b, 8: 0x5e4050, 7: 0x444756, 6: 0x46433f, 5: 0x552631, 4: 0x45423c, 3: 0x56483a, 2: 0x404449, 1: 0x3f4954 };
  const FLOORS = {
    left: { 10: 'wood', 9: 'wood', 8: 'pinkCarpet', 7: 'woodDark', 6: 'woodDark', 5: 'carpetRed', 4: 'woodDark', 3: 'wood', 2: 'concrete', 1: 'stone' },
    right: { 10: 'woodDark', 9: 'woodDark', 8: 'woodDark', 7: 'woodDark', 6: 'tileDirty', 5: 'woodDark', 4: 'woodDark', 3: 'woodDark', 2: 'woodDark', 1: 'tile' }
  };
  const DOOR_COLORS = { 10: 0x4a3628, 9: 0x3d3027, 8: 0x4b2f3d, 7: 0x2c3040, 6: 0x343536, 5: 0x401923, 4: 0x352b25, 3: 0x44352a, 2: 0x2d3238, 1: 0x2e3c49 };

  // ============================================================
  // 全局贴图与共享材质
  // ============================================================
  const talismanTex = canvasTex(96, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#c9ac64'; c.fillRect(5, 5, w - 10, h - 10); c.strokeStyle = 'rgba(130,92,36,.6)'; c.lineWidth = 2; c.strokeRect(7, 7, w - 14, h - 14);
    c.strokeStyle = '#9d2f2b'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(w / 2, 30); c.lineTo(w / 2, h - 28); c.stroke(); c.beginPath(); c.moveTo(23, 62); c.lineTo(72, 48); c.lineTo(28, 102); c.lineTo(72, 126); c.lineTo(22, 168); c.lineTo(72, 186); c.lineTo(30, 226); c.stroke(); c.beginPath(); c.arc(w / 2, 28, 9, 0, Math.PI * 2); c.stroke();
  });
  const talismanMat = new T.MeshBasicMaterial({ map: talismanTex, transparent: true, side: T.DoubleSide, depthWrite: false, toneMapped: false });
  const bloodTex = canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); const r = mulberry(921);
    c.fillStyle = 'rgba(72,16,22,.72)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(w * .5 + (r() - .5) * 100, h * .5 + (r() - .5) * 80, 25 + r() * 48, 10 + r() * 30, r() * 3, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(${90 + Math.floor(r() * 40)},${18 + Math.floor(r() * 12)},${22 + Math.floor(r() * 12)},.55)`; c.beginPath(); c.ellipse(w * .5 + (r() - .5) * 190, h * .5 + (r() - .5) * 150, 4 + r() * 12, 18 + r() * 50, 0, 0, Math.PI * 2); c.fill(); }
  });
  const stainMats = { red: new T.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, opacity: .72, toneMapped: false }), dark: new T.MeshBasicMaterial({ color: 0x0a0b0e, transparent: true, opacity: .3, map: bloodTex, depthWrite: false }) };
  const paperDollTex = canvasTex(96, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#d8ceb9'; c.beginPath(); c.arc(w / 2, 38, 22, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(26, 62); c.lineTo(70, 62); c.lineTo(86, 142); c.lineTo(10, 142); c.closePath(); c.fill(); c.strokeStyle = 'rgba(70,50,45,.45)'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#3a2e2c'; c.beginPath(); c.arc(w / 2 - 8, 36, 3, 0, Math.PI * 2); c.arc(w / 2 + 8, 36, 3, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#a94845'; c.lineWidth = 4; c.beginPath(); c.arc(w / 2, 46, 8, .1 * Math.PI, .9 * Math.PI); c.stroke(); });
  const paperDollMat = new T.MeshBasicMaterial({ map: paperDollTex, transparent: true, side: T.DoubleSide, alphaTest: .1, toneMapped: false });
  const eyesWhite = new T.MeshBasicMaterial({ color: 0xe7dfd3, toneMapped: false }), eyesIris = new T.MeshBasicMaterial({ color: 0x632d3b, toneMapped: false }), eyesPupil = new T.MeshBasicMaterial({ color: 0x09090d, toneMapped: false });

  // 逐层壁纸贴图：条纹 / 暗花 / 霉斑 / 裂纹，避免大块纯色墙
  const wallMatCache = {};
  function wallMat(f) {
    if (wallMatCache[f]) return wallMatCache[f];
    const base = WALLS[f] || 0x454a50, hex = '#' + base.toString(16).padStart(6, '0');
    const tex = canvasTex(512, 512, c => {
      const w = 256, h = 256;
      c.scale(2, 2);
      c.fillStyle = hex; c.fillRect(0, 0, w, h); const r = mulberry(400 + f * 37);
      // 壁纸条纹
      for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? 'rgba(255,240,215,.045)' : 'rgba(0,0,0,.10)'; c.fillRect(x, 0, 10, h); c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(x + 22, 0, 2, h); }
      // 暗花 / 菱形墙纸
      c.strokeStyle = f === 5 ? 'rgba(170,80,96,.28)' : 'rgba(225,205,175,.07)'; c.lineWidth = 2;
      for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) { const cx = 16 + rx * 64 + (ry % 2) * 32, cy = 32 + ry * 64; c.beginPath(); c.moveTo(cx, cy - 13); c.lineTo(cx + 11, cy); c.lineTo(cx, cy + 13); c.lineTo(cx - 11, cy); c.closePath(); c.stroke(); }
      // 受潮 / 剥落 / 裂纹
      for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(18,14,12,${.06 + r() * .12})`; c.beginPath(); c.ellipse(r() * w, 100 + r() * 150, 12 + r() * 30, 8 + r() * 22, r() * 3, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = 'rgba(15,10,8,.22)'; c.lineWidth = 1.3; for (let i = 0; i < 5; i++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 24; y += 10 + r() * 24; c.lineTo(x, y); } c.stroke(); }
      // 下半墙的旧漆与竖向护墙板，阴影落在墙根和顶角。
      c.fillStyle = f === 5 ? '#491322aa' : '#14222899'; c.fillRect(0, 171, w, 85);
      for (let x = 0; x < w; x += 32) {
        c.fillStyle = '#080b0e88'; c.fillRect(x, 172, 1.5, 84);
        c.fillStyle = '#e4c28b25'; c.fillRect(x + 1.5, 172, 1, 84);
      }
      const shade = c.createLinearGradient(0, 0, 0, h);
      for (const [v, a] of [[0,.64],[.13,0],[.66,0],[.67,.48],[.71,0],[.87,0],[1,.67]]) shade.addColorStop(v, `rgba(5,6,8,${a})`);
      c.fillStyle = shade; c.fillRect(0, 0, w, h);
      K.grain(c, 120 + f, 17);
    });
    wallMatCache[f] = K.relief(tex, .035); return wallMatCache[f];
  }

  // ============================================================
  // 几何小工具
  // ============================================================
  function fb(parent, f, px, ly, wpx, dpx, hM, mat, yoff, ry) {
    const mesh = box(parent, wpx * S, hM, dpx * S, mat, X(px), baseOf(f) + (yoff || 0) + hM / 2, Z(ly), ry || 0);
    if (mat === wallMatCache[f]) K.clad(mesh, 3.25, K.APT_WALL_H, yoff || 0);
    return mesh;
  }
  function lg(parent, f, px, ly, yoff, ry) { const g = new T.Group(); g.position.set(X(px), baseOf(f) + (yoff || 0), Z(ly)); if (ry) g.rotation.y = ry; parent.add(g); return g; }
  function floorAt(parent, f, x0, x1, ly0, ly1, mat, yoff) { return floorPlane(parent, (x1 - x0) * S, (ly1 - ly0) * S, mat, X((x0 + x1) / 2), baseOf(f) + (yoff || 0), Z((ly0 + ly1) / 2)); }
  function stainWall(parent, f, px, ly, wM, hM, yM, ry, mat) { const m = plane(parent, wM, hM, mat || stainMats.red, X(px), baseOf(f) + yM, Z(ly), ry || 0); return m; }
  function talismanOn(parent, f, px, ly, yM, ry, rx, sc) { const m = new T.Mesh(new T.PlaneGeometry(.19 * (sc || 1), .5 * (sc || 1)), talismanMat); m.position.set(X(px), baseOf(f) + yM, Z(ly)); m.rotation.y = ry || 0; if (rx) m.rotation.x = rx; parent.add(m); return m; }
  function paperDoll(parent, f, px, ly, yM, ry) { const m = new T.Mesh(new T.PlaneGeometry(.32, .54), paperDollMat); m.position.set(X(px), baseOf(f) + yM, Z(ly)); m.rotation.y = ry === undefined ? 0 : ry; parent.add(m); return m; }
  function signAt(parent, f, opts, px, ly, yM, mw, mh, ry) { const m = signMesh(Object.assign({ mw: mw || 1.6, mh: mh || .35 }, opts)); m.position.set(X(px), baseOf(f) + yM, Z(ly)); m.rotation.y = ry || 0; parent.add(m); return m; }
  function glowAt(parent, f, px, ly, yM, color, size, opacity) { const sp = glowSprite(color, size || 1.2, opacity === undefined ? .4 : opacity); sp.position.set(X(px), baseOf(f) + yM, Z(ly)); parent.add(sp); return sp; }

  // ---------- 本地家具 ----------
  function mkTV(g, opt) {
    opt = opt || {}; const screen = new T.Mesh(new T.PlaneGeometry(opt.sw || 1.12, opt.sh || .64), new T.MeshBasicMaterial({ color: 0x183a4c, toneMapped: false })); 
    box(g, 1.35, .86, .16, lam(0x46423c), 0, .9, 0); box(g, 1.17, .68, .02, lam(0x12100f), 0, .9, .085); screen.position.set(0, .9, .098); g.add(screen);
    box(g, .62, .06, .36, lam(0x3d3631), 0, .43, .02); box(g, .06, .12, .2, lam(0x221b18), -.2, .36, .02); box(g, .06, .12, .2, lam(0x221b18), .2, .36, .02);
    cyl(g, .012, .012, .55, lam(0x909b9e), .45, 1.55, -.05, 5).rotation.z = -.45; cyl(g, .012, .012, .6, lam(0x909b9e), .38, 1.57, -.05, 5).rotation.z = .3;
    box(g, .4, .09, .28, lam(0x181b20), .86, .05, .2); // 遥控器/机顶盒
    return screen;
  }
  function mkSofa(g, w, color, accent) {
    const c = color || 0x3e3b48, c2 = accent || 0x55505f;
    box(g, w, .32, .82, lam(c), 0, .26, .04); box(g, w, .64, .25, lam(c2), 0, .64, -.38);
    box(g, .22, .5, .84, lam(c), -w / 2 + .11, .48, .04); box(g, .22, .5, .84, lam(c), w / 2 - .11, .48, .04);
    const n = Math.max(2, Math.round(w / .62)); for (let i = 0; i < n; i++) { const x = -w / 2 + .26 + (i + .5) * (w - .52) / n; box(g, (w - .6) / n, .13, .62, lam(c2), x, .48, .06); box(g, (w - .6) / n * .84, .36, .12, lam(c2), x, .79, -.24); }
    for (const sx of [-w / 2 + .16, w / 2 - .16]) box(g, .08, .1, .08, lam(0x15110f), sx, .05, -.28), box(g, .08, .1, .08, lam(0x15110f), sx, .05, .32);
  }
  function mkTable(g, w, d, h, topMat, cloth) {
    box(g, w, .08, d, topMat || lam(0x4c3728), 0, h, 0); if (cloth) { box(g, w + .12, .035, d + .12, lam(cloth), 0, h + .06, 0); box(g, w + .1, .5, .03, lam(cloth), 0, h - .24, d / 2 + .05); box(g, w + .1, .5, .03, lam(cloth), 0, h - .24, -d / 2 - .05); }
    for (const sx of [-w / 2 + .1, w / 2 - .1]) for (const sz of [-d / 2 + .1, d / 2 - .1]) box(g, .08, h, .08, lam(0x2c2119), sx, h / 2, sz);
  }
  function mkChair(g) { box(g, .48, .06, .46, lam(0x4e392b), 0, .46, 0); for (const sx of [-.2, .2]) for (const sz of [-.18, .18]) box(g, .055, .46, .055, lam(0x2c2119), sx, .23, sz); box(g, .48, .56, .06, lam(0x4e392b), 0, .8, -.2); }
  function mkBed(g, w, l, sheet, pillow, headboard) {
    const sh = sheet || 0x813737, pi = pillow || 0xd8cbb6;
    box(g, w, .28, l, lam(headboard || 0x3b2b22), 0, .16, 0); box(g, w - .08, .2, l - .08, lam(sh), 0, .4, 0);
    box(g, w * .42, .12, .5, lam(pi), -w * .16, .55, -l / 2 + .38); box(g, w * .32, .1, .42, lam(pi), w * .14, .54, -l / 2 + .4);
    box(g, w + .08, .85, .1, lam(headboard || 0x3b2b22), 0, .55, -l / 2 - .02);
    box(g, w + .08, .13, .73, lam(sh), 0, .53, l * .16);
  }
  function mkCabinet(g, w, h, d, mat, doors) {
    box(g, w, h, d, mat || lam(0x49382b), 0, h / 2, 0); const n = doors || 2; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * w / n; box(g, w / n - .05, h - .12, .025, lam(0x5e4a3a), x, h / 2, d / 2 + .016); cyl(g, .017, .017, .03, lam(0xc4a66e), x + (i % 2 ? -1 : 1) * (w / n * .32), h * .52, d / 2 + .045, 6).rotation.x = Math.PI / 2; }
  }
  function mkCandle(g, x, y, z, col, dyn, parentInfo) {
    cyl(g, .024, .03, .23, lam(0xd8c2a0), x, y + .115, z, 8); const fl = sph(g, .032, new T.MeshBasicMaterial({ color: 0xffb45e, toneMapped: false }), x, y + .27, z, .75, 1.6, .75); const sp = glowSprite(0xff9c58, .65, .55); sp.position.set(x, y + .29, z); g.add(sp); if (dyn && dyn.candles) dyn.candles.push({ flame: fl, glow: sp, ph: hash(x * 100 + z * 37, 3) * 6.28, base: .55 });
    return { fl, sp };
  }
  function mkDoll(g, x, y, z, s, dress, hair) {
    s = s || 1; cyl(g, .055 * s, .11 * s, .24 * s, lam(dress || 0x8b5a66), x, y + .16 * s, z, 8); sph(g, .075 * s, lam(0xd3b9a3), x, y + .35 * s, z, 1, 1.06, .94); sph(g, .08 * s, lam(hair || 0x21171b), x, y + .39 * s, z - .015 * s, 1.03, .75, 1); sph(g, .012 * s, bas(0x161216), x - .025 * s, y + .36 * s, z + .062 * s); sph(g, .012 * s, bas(0x161216), x + .025 * s, y + .36 * s, z + .062 * s); box(g, .03 * s, .012 * s, .012 * s, lam(0x9d3d48), x, y + .31 * s, z + .068 * s);
  }
  function mkPlush(g, x, y, z, s, color, seed) {
    s = s || 1; const k = color || [0xb58a77, 0x8f7e98, 0xc9a76e, 0xb37676, 0xd0c2ab][Math.floor(hash(seed || 1, 9) * 5)];
    sph(g, .16 * s, lam(k), x, y + .13 * s, z, 1, .95, .86); sph(g, .125 * s, lam(k), x, y + .29 * s, z + .03 * s, 1.04, .96, .92); sph(g, .065 * s, lam(k), x - .11 * s, y + .42 * s, z + .03 * s); sph(g, .065 * s, lam(k), x + .11 * s, y + .42 * s, z + .03 * s);
    sph(g, .02 * s, bas(0x1a1618), x - .044 * s, y + .31 * s, z + .14 * s); sph(g, .02 * s, bas(0x1a1618), x + .044 * s, y + .31 * s, z + .14 * s); sph(g, .022 * s, lam(hash(seed || 1, 11) > .6 ? 0x140f12 : 0x6b4648), x, y + .26 * s, z + .155 * s);
  }
  function mkBoxes(g, arr) { arr.forEach((b, i) => { const x = b[0], z = b[1], w = b[2], h = b[3], d = b[4], rot = b[5] || 0; const bg = new T.Group(); bg.position.set(x, b[6] || 0, z); bg.rotation.y = rot; box(bg, w, h, d, lam(i % 2 ? 0x7d6346 : 0x856a4c), 0, h / 2, 0); box(bg, w * .18, .06, d + .01, lam(0xb39a73), 0, h + .01, 0); g.add(bg); }); }
  function mkShelf(g, w, h, d, mat, rows) {
    mat = mat || lam(0x3f3228); box(g, w, .08, d, mat, 0, .04, 0); box(g, w, .08, d, mat, 0, h, 0); const n = rows || 3; for (let i = 0; i < n; i++) box(g, w, .05, d, mat, 0, h * (i + 1) / (n + 1), 0); for (const sx of [-w / 2 + .05, w / 2 - .05]) box(g, .08, h, .08, mat, sx, h / 2, -d / 2 + .04), box(g, .08, h, .08, mat, sx, h / 2, d / 2 - .04);
    for (let i = 0; i < n; i++) { const y0 = h * (i + 1) / (n + 1) + .045; for (let k = 0; k < 5; k++) { if (hash(i * 5 + k, 7) < .25) continue; const bw = .06 + hash(i * 3 + k, 8) * .08, bh = .22 + hash(k + i * 2, 9) * .13; box(g, bw, bh, d * .55, lam([0x5a3b31, 0x3e4a4d, 0x776146, 0x483b4a, 0x6a553d][Math.floor(hash(i + k, 10) * 5)]), -w / 2 + .16 + k * (w - .3) / 5, y0 + bh / 2, .02, (hash(i + k, 12) - .5) * .2); } }
  }

  // ============================================================
  // 楼层结构：墙、地板、门、楼梯、闸门
  // ============================================================
  function buildShell(group, f, dyn) {
    const base = baseOf(f), matWall = wallMat(f), matCore = matWall, matSlab = lam(0x161a20), matOuter = matWall, matBulk = wallMat(f), matDoor = lam(DOOR_COLORS[f] || 0x3a2f28);
    // 主楼板 / 本层平台 / 10楼屋顶
    fb(group, f, 590, 320, 1060, 600, .16, matSlab, -.16);
    fb(group, f, 1176, 510, 112, 180, .16, matSlab, -.16);
    if (f === 10) fb(group, f, 590, 320, 1060, 600, .14, matSlab, FH - .14);
    floorAt(group, f, 1120, 1232, 420, 600, floorMat('concrete', M(112), M(180), 1.0), .006);
    // 走廊地面
    floorAt(group, f, 80, 1120, 390, 520, floorMat(f === 5 ? 'wallRedCarpet' : f === 1 ? 'stone' : 'concrete', M(1040), M(130), 1.35), .012);
    // 左右房间地面
    floorAt(group, f, 80, 590, 40, 390, floorMat(FLOORS.left[f] || 'wood', M(510), M(350), 1.7), .012);
    floorAt(group, f, 690, 1100, 40, 390, floorMat(FLOORS.right[f] || 'woodDark', M(410), M(350), 1.7), .012);
    // 结构墙
    fb(group, f, 600, 30, 1040, 20, K.APT_WALL_H, matWall, 0);                    // 北墙
    fb(group, f, 640, 215, 100, 350, K.APT_WALL_H, matCore, 0);                   // 中央管井/核心墙
    fb(group, f, 1110, 230, 20, 380, FH + .16, matOuter, 0);                      // 右侧房间与楼梯井隔墙
    // 房间南墙（留 300–360 / 870–930 两处门洞）
    fb(group, f, 190, 400, 220, 20, K.APT_WALL_H, matWall, 0);
    fb(group, f, 475, 400, 230, 20, K.APT_WALL_H, matWall, 0);
    fb(group, f, 780, 400, 180, 20, K.APT_WALL_H, matWall, 0);
    fb(group, f, 1015, 400, 170, 20, K.APT_WALL_H, matWall, 0);
    fb(group, f, 330, 400, 60, 20, K.APT_WALL_H - 2.22, matWall, 2.22);            // 门楣
    fb(group, f, 900, 400, 60, 20, K.APT_WALL_H - 2.22, matWall, 2.22);
    fb(group, f, 600, 560, 1040, 80, K.APT_WALL_H, matBulk, 0);                   // 走廊南侧厚楼板/墙
    fb(group, f, 70, 320, 20, 600, K.APT_WALL_H, matOuter, 0);                    // 公寓西外墙
    if (f === 10) fb(group, f, 1176, 410, 112, 20, FH, lam(0x111418), 0);          // 10F 楼梯井北端封墙（天台门方向）
    fb(group, f, 1176, 608, 112, 16, FH + .15, lam(0x12151b), 0);                 // 楼梯平台南端的暗墙（转角处的视觉封口）
    // 走廊南墙上的踢脚/腰线与水渍
    const trim = K.moldings(group);
    const bands = [[.09, .18, .07, 0x221f20], [1.045, .064, .055, 0x56473a],
      [1.085, .017, .065, 0x938069], [3.02, .24, .16, 0x363837], [2.89, .05, .2, 0x1d2327]];
    for (const [y, h, depth, color] of bands) {
      for (const [x0, x1, z] of [[80,1100,40], [80,1120,520], [80,300,410], [360,590,410],
        [690,870,410], [930,1100,410], [80,300,390], [360,870,390], [930,1100,390]]) {
        trim(M(x1-x0), h, depth, color, X((x0+x1)/2), base+y, Z(z));
      }
      for (const x of [80,590,690,1100]) {
        const end = x === 80 ? 520 : 390;
        trim(depth, h, M(end-40), color, X(x), base+y, Z((end+40)/2));
      }
    }
    // 走廊顶梁和明装供水管，卡箍沿管线等距分布。
    for (const x of [210, 555, 815, 1070]) trim(.21, .19, 2.75, 0x333637, X(x), base+3.045, Z(465));
    for (const z of [507, 512]) {
      cyl(group, .039, .039, 26, phong(0x534b42), X(600), base+2.81, Z(z), 12).rotation.z = Math.PI/2;
    }
    for (let x = 110; x < 1120; x += 92) trim(.055, .06, .41, 0x77746a, X(x), base+2.76, Z(512));
    for (let i = 0; i < 3; i++) { const sx = [250, 520, 840][i]; stainWall(group, f, sx, 518, 1.2 + hash(f * 3 + i, 2) * 1.3, .9 + hash(f + i, 4) * .9, 1.35 + hash(i, 6) * .5, Math.PI, i === 1 ? stainMats.red : stainMats.dark); }
    // 走廊门（固定封死的侧面门，增加住宅楼真实感）
    for (const dx of [150, 480, 760, 1020]) {
      const dg = lg(group, f, dx, 411.5, 0, 0);
      box(dg, .92, 2.14, .055, lam(0x1a1c20), 0, 1.08, .0); box(dg, .82, 2.02, .06, lam(DOOR_COLORS[f] || 0x3a2f28), 0, 1.03, .035); box(dg, .06, .16, .06, lam(0x9a8865), .28, 1.05, .085);
      for (const side of [-1, 1]) {
        trim(.063, 2.17, .14, 0x524234, X(dx)+side*.441, base+1.09, Z(413));
        trim(.032, 1.79, .034, 0x594b3d, X(dx)+side*.318, base+1.07, Z(414.2));
      }
      for (const y of [.19,.86,1.18,1.94]) trim(.63, .036, .034, 0x594b3d, X(dx), base+y, Z(414.2));
      trim(.99, .095, .15, 0x57493b, X(dx), base+2.15, Z(413));
      trim(.17, .035, .06, 0xbda681, X(dx)+.23, base+1.07, Z(416));
      cyl(dg, .026, .026, .04, lam(0x918068), 0, 1.59, .071, 12).rotation.x = Math.PI/2;
      fillTinyPlate(dg, f, dx, i => i);
    }
    // 中央核心墙上的楼层圆牌与竖匾
    signAt(group, f, { text: String(f), size: 120, w: 160, h: 160, shape: 'round', bg: 'rgba(7,10,15,.96)', border: 'rgba(220,186,128,.78)', mw: .7, mh: .7 }, 640, 390.8, 2.14, .7, .7, 0);
    signAt(group, f, { text: '幸福小区 · 一号公寓', size: 40, w: 512, h: 76, bg: 'rgba(8,12,17,.55)', border: false, color: 'rgba(190,205,210,.5)', mw: 2.5, mh: .37 }, 640, 390.9, 1.55, 2.5, .37, 0);
    // 管道（核心墙前）
    for (const px of [616, 664]) { cyl(group, .035, .035, 2.9, lam(0x4e5a64), X(px), base + 1.51, Z(394.5), 8); cyl(group, .06, .06, .09, lam(0x6e7c84), X(px), base + 2.15, Z(394.5), 8); }
    // 主门门框、打开的门扇、门牌
    const doors = [[330, -1], [900, 1]];
    doors.forEach((d, idx) => {
      const dx = d[0]; const hingeX = dx < 400 ? 300 : 870;
      box(group, .11, 2.24, .52, lam(0x231d19), X(dx - 32), base + 1.12, Z(400), 0); box(group, .11, 2.24, .52, lam(0x231d19), X(dx + 32), base + 1.12, Z(400), 0);
      for (const z of [389,411]) {
        trim(1.8, .115, .087, 0x614f3b, X(dx), base+2.205, Z(z));
        for (const side of [-1,1]) trim(.095, 2.15, .086, 0x534334, X(dx)+side*.808, base+1.075, Z(z));
      }
      trim(1.5, .025, .5, 0x5e574b, X(dx), base+.021, Z(400));
      const dg = lg(group, f, hingeX, 390, 0, dx < 400 ? 1.25 : 1.16);
      dyn.doors.push({ mesh: dg, angle: dg.rotation.y, key: f + ':' + dx });
      box(dg, 1.46, 2.12, .066, matDoor, .73, 1.08, 0);
      for (const side of [-1,1]) {
        for (const x of [.12,.73,1.34]) box(dg, .055, 1.94, .026, lam(0x584736), x, 1.08, side*.04);
        for (const y of [.14,.93,2.02]) box(dg, 1.28, .063, .027, lam(0x584736), .73, y, side*.04);
        box(dg, .21, .038, .065, phong(0xa3885c), 1.23, 1.05, side*.082);
      }
      for (const y of [.25,1.89]) cyl(dg, .036, .036, .16, phong(0x88755b), 0, y, 0, 12);
      const meta = D.FLOOR_META[f]; const label = idx === 0 ? meta.left : meta.right;
      signAt(group, f, { lines: [{ text: label, size: 46, color: '#efd9b3' }], w: 512, h: 92, bg: 'rgba(8,11,16,.93)', border: 'rgba(223,181,115,.48)', mw: 2.4, mh: .43 }, dx, 410.8, 2.48, 2.4, .43, 0);
    });
    trim.finish();
    // 走廊声控灯（两盏 / 层）
    for (const px of [360, 900]) {
      cyl(group, .01, .01, .28, lam(0x121619), X(px), base + 2.98, Z(470), 5);
      box(group, .62, .09, .28, lam(0x222930), X(px), base + 2.82, Z(470)); box(group, .48, .028, .2, new T.MeshBasicMaterial({ color: 0xf1d8a9, toneMapped: false }), X(px), base + 2.765, Z(470));
      const sp = glowAt(group, f, px, 470, 2.72, 0xffd7a0, 1.35, .28); dyn.hallGlows.push(sp);
    }
    // 楼梯：每层 1..9 有一段向上的楼梯；10 楼只到平台
    if (f < 10) buildStairFlight(group, f);
    // 墙上的小广告/褪色告示
    if (f !== 5 && f !== 7) { signAt(group, f, { lines: [{ text: ['请勿在楼道内吸烟', '随手关门 · 邻里和睦', '本楼无物业 · 有事找楼长', '今夜不要回头', '水费通知：请到一楼交纳'][f % 5], size: 38, color: 'rgba(215,205,185,.55)' }], w: 512, h: 78, bg: 'rgba(100,92,76,.18)', border: false, mw: 1.7, mh: .3 }, [170, 520, 810][f % 3], 519.2, 1.55, 1.7, .3, Math.PI); }
  }
  function fillTinyPlate(dg, f, dx, fn) {
    // 封死门上方的小门牌：与主门房号呼应
    const label = (dx < 400 ? `10${f}2` : `10${f}3`).replace('10102', '1002').replace('10103', '1003');
    const sm = signMesh({ text: label, size: 38, w: 160, h: 64, bg: 'rgba(16,19,24,.9)', border: 'rgba(200,180,140,.28)', mw: .42, mh: .17 }); sm.position.set(0, 2.32, .055); dg.add(sm);
  }
  function buildStairFlight(group, f) {
    const base = baseOf(f); const xC = X(1176), w = M(112), zStart = Z(420), zEnd = Z(0), steps = 12, rise = FH / steps, run = (zStart - zEnd) / steps;
    const stepMat = lam(0x565b5c), sideMat = lam(0x2c3235);
    for (let i = 0; i < steps; i++) {
      const ly = 420 - (i + .5) * 35, yTop = base + (i + 1) * rise;
      box(group, w, .27, run + .035, stepMat, xC, yTop - .135, Z(ly));
      box(group, w, .035, run + .05, lam(i % 2 ? 0x63696a : 0x5a6061), xC, yTop + .011, Z(ly));
    }
    // 侧边扶手（东侧靠墙；西侧矮护栏）
    const ang = Math.atan2(FH, zStart - zEnd), len = Math.hypot(FH, zStart - zEnd); const zc = (zStart + zEnd) / 2, yc = base + FH / 2 + .84;
    for (const [x, c] of [[X(1224), 0x4f5b62], [X(1128), 0x3b454b]]) {
      const rail = box(group, .05, .06, len, lam(c), x, yc, zc); rail.rotation.x = ang;
      const rail2 = box(group, .04, .045, len, lam(c), x, yc - .28, zc); rail2.rotation.x = ang;
      for (let k = 0; k <= 5; k++) { const t = k / 5; cyl(group, .022, .026, .86, lam(c), x, base + t * FH + .46, zStart + t * (zEnd - zStart), 6); }
    }
    // 楼梯井里的昏暗吊灯
    const sp = glowAt(group, f, 1176, 470, 2.55, 0x9db6c7, 1.3, .17);
  }

  // ============================================================
  // 闸门（3D 可视化）
  // ============================================================
  function buildGateVisual(g, def, f, parent, dyn) {
    const base = baseOf(f); const zc = Z(def.y + def.h / 2 - D.floorTop(f)); const c = def.kind; const grp = new T.Group(); grp.position.set(X(1176), base, zc); parent.add(grp);
    let mats = [];
    if (c === 'outsiders') {
      for (let i = 0; i < 8; i++) { sph(grp, .35 + hash(i, 1) * .16, lam(i % 2 ? 0x141a21 : 0x1e2229), -.95 + (i % 4) * .63 + (i > 3 ? .18 : 0), .42 + (i > 3 ? .38 : 0), (i % 2) * .25, 1.05, 1.1, .95); }
      for (let i = 0; i < 3; i++) { const p = box(grp, 2.7, .09, .16, lam(0x4a4036), 0, .75 + i * .42, -.1 + i * .12); p.rotation.z = (i - 1) * .28; }
      const sm = signMesh({ text: '别 上 来', size: 72, w: 320, h: 100, bg: 'rgba(18,8,8,.9)', color: '#d05d52', border: false, mw: 1.5, mh: .46 }); sm.position.set(0, 1.45, .33); grp.add(sm);
    } else if (c === 'mirror') {
      const mat = new T.MeshBasicMaterial({ color: 0x1f2e42, transparent: true, opacity: .78, side: T.DoubleSide }); mats.push({ mat, base: .78 });
      const p = new T.Mesh(new T.PlaneGeometry(2.7, 2.85), mat); p.position.set(0, 1.48, 0); grp.add(p);
      for (let i = 0; i < 9; i++) { const x = -1.2 + i * .3; const m = box(grp, .06, 2.8 + hash(i, 4) * .3, .05, lam(0x60718a, { transparent: true, opacity: .5 }), x, 1.45, .05 + (i % 2) * .04); m.rotation.z = (hash(i, 6) - .5) * .18; }
      for (let i = 0; i < 4; i++) { const hx = -.85 + i * .56; cyl(grp, .035, .028, .55, lam(0xb1b8b2), hx, 1.65 + (i % 2) * .2, .22, 6); sph(grp, .09, lam(0xc4c9c1), hx, 1.99 + (i % 2) * .2, .22, .8, 1.2, .6); }
      const sm = signMesh({ text: '擅 动 者 死', size: 60, w: 512, h: 92, bg: 'transparent', color: '#c44640', border: false, mw: 2.1, mh: .38 }); sm.position.set(0, 2.35, .12); grp.add(sm);
    } else if (c === 'grief') {
      const mat = new T.MeshBasicMaterial({ color: 0x3a1016, transparent: true, opacity: .72, side: T.DoubleSide }); mats.push({ mat, base: .72 });
      const p = new T.Mesh(new T.PlaneGeometry(2.75, 2.85), mat); p.position.set(0, 1.48, 0); grp.add(p);
      for (let i = 0; i < 12; i++) { const tb = cyl(grp, .024, .045, 2.6 + hash(i, 8) * .5, lam(0x511c22, { emissive: 0x1a0508 }), -1.16 + i * .21, 1.4, .06 + (i % 3) * .07, 6); tb.rotation.z = (hash(i, 9) - .5) * .5; tb.rotation.x = (hash(i, 10) - .5) * .2; }
      for (let i = 0; i < 5; i++) { sph(grp, .06, lam(0x171318), -1 + i * .5, 1.25 + (i % 2) * .4, .3, 1.2, 1.5, .4); sph(grp, .022, bas(0xd9c9b1), -1 + i * .5, 1.27 + (i % 2) * .4, .34); }
    } else {
      const mat = new T.MeshBasicMaterial({ color: 0x541a20, transparent: true, opacity: .55, side: T.DoubleSide }); mats.push({ mat, base: .55 });
      const p = new T.Mesh(new T.PlaneGeometry(2.7, 2.85), mat); p.position.set(0, 1.48, 0); grp.add(p);
      for (let i = 0; i < 22; i++) { const s = cyl(grp, .012, .018, 2.8, new T.MeshBasicMaterial({ color: 0x8f3038, transparent: true, opacity: .72 }), -1.3 + i * .124, 1.43 + (hash(i, 4) - .5) * .1, .02 + (i % 3) * .04, 5); s.rotation.z = (hash(i, 11) - .5) * .09; }
    }
    dyn.gates.push({ group: grp, def, mats });
  }
  function gateIsOpen(g, state) {
    // 房东的钥匙：临时强制开启的闸门（不改变剧情条件）
    if (state.gateForce && Number(state.gateForce[g.id]) > Date.now()) return true;
    if (g.openFlag) return !!state.flags[g.openFlag];
    if (g.needPatches) return D.PATCHES.filter(p => state.flags[p.flag]).length >= g.needPatches;
    return false;
  }

  // ============================================================
  // 逐层装修
  // ============================================================
  function makeEye(cols, rows) { const g = new T.Group(); sph(g, .14, eyesWhite, 0, 0, 0, 1.0, .62, .18); sph(g, .14, eyesIris, 0, 0, .016, .48, .48, .22); sph(g, .14, eyesPupil, 0, 0, .033, .23, .32, .2); sph(g, .14, eyesWhite, -.042, .025, .038, .1, .1, .08); return g; }

  function decorateFloor(f, group, dyn) {
    const base = baseOf(f);
    if (f === 10) {
      // 1101 楼长旧居：温暖、整齐
      const rug = floorMat('carpetRed', 5.4, 7.0, 1.2); /* 本土木地板保留，用深红地毯压一层 */
      const rugM = floorPlane(group, M(450), M(230), rug, X(310), base + .024, Z(240));
      // 西墙书架
      const sh = lg(group, 10, 142, 120, 0, Math.PI / 2); mkShelf(sh, 2.6, 2.5, .36, lam(0x4a392b), 4);
      // 沙发、茶几、坐垫
      const sf = lg(group, 10, 220, 270, 0, 0); mkSofa(sf, 2.7, 0x5c4336, 0x735645);
      const cof = lg(group, 10, 290, 170, 0, 0); mkTable(cof, 1.65, .9, .43, lam(0x4b382b)); box(cof, .45, .04, .3, lam(0xcab990), 0, .48, .08, .12); box(cof, .34, .1, .24, lam(0xd0d5cc), .34, .53, -.12, -.1); cyl(cof, .05, .07, .12, lam(0xcdbfa4), -.42, .54, .16, 10);
      // 书桌 + 遗物
      const desk = lg(group, 10, 520, 86, 0, 0); mkTable(desk, 2.65, 1.0, .8, lam(0x513b2b)); box(desk, .5, .035, .34, lam(0xe4d9bf), -.62, .85, .15, .2); box(desk, .2, .025, .14, lam(0x5e7f8f), -.62, .88, .15, .2); box(desk, .42, .055, .32, lam(0x6e3f5b), -.05, .87, -.08, -.15); box(desk, .37, .04, .28, lam(0x4e2d43), -.05, .92, -.08, -.12);
      const lamp = new T.Group(); lamp.position.set(.88, .84, .02); cyl(lamp, .025, .035, .42, lam(0x3c3a34), 0, .21, 0, 8); cyl(lamp, .17, .25, .18, new T.MeshLambertMaterial({ color: 0xd5ba8a, emissive: 0x5d4827 }), 0, .48, 0, 14); desk.add(lamp); const lgsp = glowAt(group, 10, 570, 96, 1.48, 0xffd795, 2.4, .5); dyn.lampGlows.push(lgsp);
      // 旧式挂钟、全家福
      cyl(group, .28, .28, .07, lam(0x423127), X(100), base + 2.15, Z(74), 20).rotation.x = Math.PI / 2; cyl(group, .23, .23, .08, bas(0xcbbb9b), X(100), base + 2.15, Z(70), 20).rotation.x = Math.PI / 2; box(group, .025, .14, .02, lam(0x201a16), X(100), base + 2.21, Z(65)); box(group, .11, .025, .02, lam(0x201a16), X(102.5), base + 2.15, Z(65));
      box(group, .95, .7, .05, lam(0x4a3628), X(510), base + 2.05, Z(41.5)); box(group, .82, .57, .035, lam(0xcab996), X(510), base + 2.05, Z(44)); for (let i = 0; i < 3; i++) sph(group, .09, lam(0xa8988a), X(490 + i * 20), base + 1.98, Z(46), 1, 1.2, .3); box(group, .03, .02, .02, lam(0x4a3628), X(510), base + 1.59, Z(45));
      // 1101 大幅手绘地图：立式木框，放在交互位置
      const mapCv = canvasTex(1024, 512, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#e0d0b0'); g.addColorStop(.55, '#cdbb98'); g.addColorStop(1, '#b7a17e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.strokeStyle = 'rgba(82,62,43,.28)'; c.lineWidth = 2; for (let i = 0; i < 26; i++) { const y = hash(i, 3) * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 24, w * .6, y - 22, w, y + 6); c.stroke(); }
        c.strokeStyle = 'rgba(70,52,36,.8)'; c.lineWidth = 5; c.beginPath(); c.moveTo(10, 8); c.lineTo(w - 12, 12); c.lineTo(w - 8, h - 12); c.lineTo(12, h - 8); c.closePath(); c.stroke();
        // 河与路
        c.strokeStyle = 'rgba(87,119,134,.55)'; c.lineWidth = 14; c.beginPath(); c.moveTo(30, 140); c.bezierCurveTo(250, 100, 430, 260, 760, 190); c.bezierCurveTo(880, 165, 940, 250, 1000, 240); c.stroke();
        c.strokeStyle = 'rgba(75,57,40,.55)'; c.lineWidth = 3; [[80, 360], [160, 320], [300, 370], [420, 310], [560, 360], [700, 320], [860, 380]].forEach((p, i, a) => { if (i === 0) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); }); c.stroke();
        // 建筑小图
        const blocks = [[90, 70, 78, 52, '幸福小区', 0], [150, 250, 96, 60, '一号公寓', 1], [310, 100, 92, 48, '北街 21号院', 0], [340, 280, 70, 48, '天堂电影院', 0], [520, 260, 72, 56, '游乐园', 1], [720, 80, 102, 54, '益民私立学院', 2], [830, 260, 82, 46, '？？', 1], [930, 150, 46, 34, '出口？', 2]];
        blocks.forEach((b, i) => { c.fillStyle = 'rgba(97,77,55,.28)'; c.fillRect(b[0], b[1], b[2], b[3]); c.strokeStyle = b[5] === 2 ? '#9a2d2b' : 'rgba(61,46,34,.85)'; c.lineWidth = b[5] === 2 ? 5 : 2.5; c.strokeRect(b[0], b[1], b[2], b[3]); if (b[5] === 2) { c.save(); c.strokeStyle = '#a73330'; c.lineWidth = 7; for (let k = 1; k <= 2; k++) { c.beginPath(); c.ellipse(b[0] + b[2] / 2, b[1] + b[3] / 2, b[2] * .62 + k * 9, b[3] * .72 + k * 8, .18, 0, Math.PI * 2); c.stroke(); } c.restore(); }
          c.fillStyle = b[5] === 2 ? '#8e2b2a' : '#3d3024'; c.textAlign = 'center'; c.font = b[5] === 2 ? '700 26px "KaiTi",serif' : '600 23px "KaiTi",serif'; c.fillText(b[4], b[0] + b[2] / 2, b[1] + b[3] + 28); });
        // 红问号与圈
        c.strokeStyle = '#a52e2c'; c.lineWidth = 8; c.beginPath(); c.ellipse(952, 172, 42, 32, .16, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#a52e2c'; c.font = '700 82px "KaiTi",serif'; c.textAlign = 'center'; c.fillText('？', 952, 200);
        c.font = '700 40px "KaiTi",serif'; c.fillStyle = '#6e2825'; c.fillText('出 口 ？', 940, 410);
        c.textAlign = 'left'; c.font = '700 36px "KaiTi",serif'; c.fillStyle = '#4a3727'; c.fillText('幸福小区周边 · 楼长手绘', 50, 52); c.font = '500 22px "KaiTi",serif'; c.fillStyle = 'rgba(70,52,36,.7)'; c.fillText('“最深处、脑海中、人心里 —— 走完每一层盒子。”', 52, 474);
        // 罗盘
        c.save(); c.translate(950, 90); c.strokeStyle = '#5c4430'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 26, 0, Math.PI * 2); c.stroke(); c.fillStyle = '#5c4430'; c.beginPath(); c.moveTo(0, -20); c.lineTo(7, 0); c.lineTo(0, 20); c.lineTo(-7, 0); c.closePath(); c.fill(); c.font = '700 17px serif'; c.fillText('N', -6, -31); c.restore();
        // 折痕
        c.strokeStyle = 'rgba(70,50,32,.24)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(w * i / 4, 0); c.lineTo(w * i / 4 + 6, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2 + 5); c.stroke();
      });
      const board = new T.Group(); board.position.set(X(315), base, Z(150)); group.add(board);
      const frame = box(board, M(345), 2.02, .12, lam(0x523c2a), 0, 1.65, 0); const mapMesh = new T.Mesh(new T.PlaneGeometry(M(320), 1.72), new T.MeshLambertMaterial({ map: mapCv })); mapMesh.position.set(0, 1.65, .067); board.add(mapMesh);
      for (const sx of [-1.4, 1.4]) { box(board, .11, 2.85, .14, lam(0x463225), sx, 1.42, -.02); box(board, .6, .08, .52, lam(0x3a2a1e), sx, .04, -.02); }
      box(board, 4.4, .1, .16, lam(0x523c2a), 0, .64, 0);
      // 1103 空房
      const eb = lg(group, 10, 800, 140, 0, 0); mkBed(eb, 2.5, 3.6, 0x5b626b, 0xb8b7ae); mkBoxes(group, [[X(760), Z(260), .7, .5, .6, .1], [X(890), Z(290), .9, .45, .65, -.2]]); // 空房间
      for (let i = 0; i < 4; i++) mkPlush(group, X(760 + i * 42), .03, Z(340 + (i % 2) * 12), .7, 0x686d79, i + 50);
    }
    if (f === 9) {
      // 1091 楼长的记忆 · 十六岁的家
      const tv9 = lg(group, 9, 242, 68, 0, 0); box(tv9, 2.45, .92, .64, lam(0x48362b), 0, .46, 0); box(tv9, 2.56, .07, .73, lam(0x5c4837), 0, .955, 0); box(tv9, 1.0, .44, .04, lam(0x392a20), -.55, .48, .34); box(tv9, 1.0, .44, .04, lam(0x392a20), .55, .48, .34); cyl(tv9, .016, .016, .03, lam(0xb29d70), -.55, .48, .37, 6).rotation.x = Math.PI / 2; cyl(tv9, .016, .016, .03, lam(0xb99a62), .55, .48, .37, 6).rotation.x = Math.PI / 2;
      const tvSet9 = lg(group, 9, 242, 66, 1.0, 0); mkTV(tvSet9, { sw: 1.15, sh: .65 });
      const sf = lg(group, 9, 485, 72, 0, 0); mkSofa(sf, 2.5, 0x564337, 0x6f5545); const cof = lg(group, 9, 478, 152, 0, 0); mkTable(cof, 1.3, .7, .4, lam(0x473427)); box(cof, .3, .05, .22, lam(0xc5b592), -.2, .46, .02, .14); cyl(cof, .045, .06, .12, lam(0xa8a08e), .3, .53, -.1, 10);
      // 相框+黑纱（挂在北墙，避开沙发上方字母表）
      const mf = lg(group, 9, 388, 42, 1.62, 0); box(mf, .7, .88, .07, lam(0x17151a), 0, 0, 0); box(mf, .56, .7, .04, lam(0x999793), 0, .02, .04); sph(mf, .15, lam(0xb7b0a3), 0, .12, .065, 1, 1.18, .2); box(mf, .35, .26, .02, lam(0x141418), 0, -.2, .07); const rb1 = box(mf, .5, .1, .03, lam(0x151318), 0, .45, .07, 0); rb1.rotation.z = .3; const rb2 = box(mf, .5, .1, .03, lam(0x151318), 0, .45, .07, 0); rb2.rotation.z = -.3;
      // 火盆
      cyl(group, .46, .32, .28, lam(0x3b2520), X(338), base + .16, Z(292), 16); cyl(group, .34, .34, .08, bas(0x3d1414), X(338), base + .3, Z(292), 16); for (let i = 0; i < 6; i++) sph(group, .07, new T.MeshBasicMaterial({ color: i % 2 ? 0xff9150 : 0xffc46e, toneMapped: false }), X(338 + (hash(i, 3) - .5) * 36), base + .35 + hash(i, 4) * .08, Z(292 + (hash(i, 5) - .5) * 36), 1.4, .7, 1.4); const fireGlow = glowAt(group, 9, 338, 292, .55, 0xff8b55, 2.3, .48); dyn.fireGlow = fireGlow;
      // 墙上的字母表、小衣服、玩具堆
      const ab = canvasTex(512, 360, (c, w, h) => { c.fillStyle = '#d8c9a6'; c.fillRect(0, 0, w, h); c.fillStyle = '#6d4d38'; c.font = '700 64px serif'; c.textAlign = 'center'; c.fillText('A B C  D E F', w / 2, 90); c.fillText('G H I  J K L', w / 2, 190); c.fillText('M N O  P Q R', w / 2, 290); c.strokeStyle = '#8e6e49'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); }); const abm = new T.Mesh(new T.PlaneGeometry(2.6, 1.8), new T.MeshLambertMaterial({ map: ab })); abm.position.set(X(520), base + 1.95, Z(40.5)); group.add(abm);
      for (let i = 0; i < 10; i++) mkPlush(group, X(112 + (i % 5) * 27), .04 + Math.floor(i / 5) * .04, Z(108 + Math.floor(i / 5) * 26 + (i % 2) * 10), .6, [0x85756e, 0xbc927a, 0x74888e, 0xc3ac86][i % 4], i + 91);
      for (let i = 0; i < 4; i++) paperDoll(group, 9, 105 + i * 17, 74 + i * 5, 1.32, 0.05);
      // 血丝网（试炼前）
      const web = new T.Group(); const wm = new T.MeshBasicMaterial({ color: 0x7c232b, transparent: true, opacity: .55 }); for (let i = 0; i < 13; i++) { const tb = cyl(web, .018, .035, 4 + hash(i, 8) * 3, wm, X(160 + hash(i, 2) * 480), base + 1.6 + hash(i, 6) * 1.2, Z(80 + hash(i, 3) * 260), 6); tb.rotation.z = (hash(i, 4) - .5) * 1.3; tb.rotation.x = (hash(i, 5) - .5) * 1.1; } group.add(web); dyn.bloodWeb = web;
      // 1094 木偶房：旋转木马零件、幕布、票根
      const dst = new T.Group(); dst.position.set(X(1025), base, Z(300)); group.add(dst); cyl(dst, .05, .07, 2.3, lam(0x8b6e47), 0, 1.15, 0, 8); cyl(dst, .28, .38, .18, lam(0x6d2432), 0, .12, 0, 14); for (let i = 0; i < 4; i++) { const horse = new T.Group(); horse.position.set(0, .9 + i * .25, 0); horse.rotation.y = i * 1.4; box(horse, .78, .22, .26, lam(i % 2 ? 0x8e4e59 : 0x6d3f50), .28, 0, 0); box(horse, .2, .38, .2, lam(0xb28c64), .66, .14, 0); box(horse, .26, .38, .2, lam(0xb28c64), .66, .43, 0); dst.add(horse); } box(dst, 1.4, .1, .8, lam(0x4a2d38), 0, .24, 0, .4);
      // 紫色舞台幕布
      const curtain = lg(group, 9, 770, 42, 0, 0); for (let i = 0; i < 4; i++) { const c = box(curtain, .15, 2.9, .12, lam(0x392b4b), -.8 + i * .22, 1.45, 0); c.rotation.z = (i % 2 ? .07 : -.07); } const curtain2 = lg(group, 9, 1086, 230, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const c = box(curtain2, .14, 2.9, .12, lam(0x302440), -.6 + i * .21, 1.45, 0); c.rotation.z = (i % 2 ? -.06 : .06); }
      const pg = glowAt(group, 9, 880, 206, 1.4, 0x9c6ce0, 3.4, .22); dyn.puppetGlow = pg;
      for (let i = 0; i < 7; i++) { const m = new T.Mesh(new T.PlaneGeometry(.26, .13), new T.MeshBasicMaterial({ color: 0xc5b58f, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.rotation.z = hash(i, 4) * 3; m.position.set(X(720 + hash(i, 3) * 250), base + .025, Z(260 + hash(i, 5) * 110)); group.add(m); }
    }
    if (f === 8) {
      // 1084 瞳屋：粉紫色公主房 + 满屋娃娃
      const bed = lg(group, 8, 165, 76, 0, 0); mkBed(bed, 3.0, 1.9, 0xb25e80, 0xead6de, 0x5a3848); const canopy = lg(group, 8, 165, 58, 0, 0); for (const sx of [-1.55, 1.55]) cyl(canopy, .04, .04, 2.9, lam(0xa7869b), sx, 1.45, 0, 6); box(canopy, 3.2, .1, .4, lam(0x70475f), 0, 2.9, 0); for (let i = 0; i < 5; i++) box(canopy, .12, 1.55, .02, lam(0xb682a1, { transparent: true, opacity: .7 }), -1.38 + i * .69, 2.1, .19); box(canopy, 3.2, .05, .05, lam(0xbf92a8), 0, 2.9, .22);
      for (let i = 0; i < 6; i++) mkPlush(bed, -.9 + i * .34, .57, .18 + (i % 2) * .12, .52, i % 2 ? 0xdca4ba : 0xd6c4b7, i + 300);
      mkDoll(group, X(220), base, Z(120), 1.15, 0xd1859e, 0x3a252b);
      // 钢琴/书桌
      const desk = lg(group, 8, 500, 70, 0, 0); box(desk, 2.9, .88, .95, lam(0x302329), 0, .46, 0); box(desk, 2.75, .12, .42, bas(0xe3ddd0), 0, .94, -.16); for (let i = 0; i < 23; i++) box(desk, .085, .035, .28, bas(0x17161a), -1.29 + i * .117, .98, -.16); box(desk, 1.1, .04, .48, lam(0xd7c8b1), 0, .925, .23, -.05); box(desk, .7, .03, .34, lam(0xb98a9c), -.42, .93, .25, .14); mkDoll(desk, .95, .9, -.07, .7, 0xdba5b5, 0x4a3038);
      // 玩具堆与大毛绒狗（应月）
      for (let i = 0; i < 16; i++) mkPlush(group, X(232 + (i % 8) * 23 + (i > 7 ? 10 : 0)), .03 + Math.floor(i / 8) * .05, Z(232 + (i % 3) * 12), .72, [0xd18fa6, 0xc7a98d, 0xa48aa4, 0xd9c7b7, 0xb47c87][i % 5], i + 600);
      mkPlush(group, X(300), .03, Z(260), 1.55, 0xb6a18e, 900);
      // 鱼缸与柜子
      const tankStand = lg(group, 8, 520, 243, 0, 0); box(tankStand, 1.45, .86, .92, lam(0x343941), 0, .43, 0); const tank = new T.Group(); tank.position.set(0, .88, 0); const glassMat = new T.MeshPhongMaterial({ color: 0x8dc7d4, transparent: true, opacity: .18, depthWrite: false, shininess: 140 }); box(tank, 1.15, .02, .7, glassMat, 0, .0, 0); for (const sx of [-.575, .575]) box(tank, .02, .62, .7, glassMat, sx, .31, 0); for (const sz of [-.35, .35]) box(tank, 1.15, .62, .02, glassMat, 0, .31, sz); box(tank, 1.17, .03, .72, glassMat, 0, .62, 0);
      for (let i = 0; i < 7; i++) { const peb = sph(tank, .04, lam([0xc7b49b, 0x8aa4a9, 0xb69cae][i % 3]), -.42 + i * .14, .04, -.12 + (i % 3) * .08, 1.4, .45, 1); }
      const fish1 = sph(tank, .07, new T.MeshBasicMaterial({ color: 0xefa65d, toneMapped: false }), -.2, .34, 0, 1.45, .72, .72); const fish2 = sph(tank, .06, new T.MeshBasicMaterial({ color: 0xe9b367, toneMapped: false }), .2, .4, .05, 1.45, .72, .72); tankStand.add(tank); dyn.fish = { tank, fish1, fish2, stand: tankStand }; const tg = glowAt(group, 8, 520, 243, 1.55, 0x8bd9e0, 1.6, .25); dyn.tankGlow = tg; fish1.visible = fish2.visible = false;
      // 墙上的儿童画与粉灯
      const pic = lg(group, 8, 130, 200, 0, Math.PI / 2); box(pic, .72, .95, .04, lam(0x6e4c5e), 0, 0, 0); box(pic, .58, .8, .03, lam(0xd8cbb9), 0, 0, .035); for (let i = 0; i < 4; i++) box(pic, .4, .025, .01, lam(0x8e4e59), -.03, .2 - i * .13, .06, (i - 1.5) * .2);
      const pinkSp = glowAt(group, 8, 300, 190, 2.55, 0xf0a9c4, 4.6, .34); dyn.pinkGlow = pinkSp;
      // 满屋的眼睛
      const eyeDefs = [[110, 41.2, 2.1, 0, .55], [220, 41.2, 2.5, 0, .45], [310, 41.2, 1.5, 0, .5], [410, 41.2, 2.35, 0, .5], [500, 41.2, 2.6, 0, .48], [565, 41.2, 1.75, 0, .55], [84, 110, 2.3, Math.PI / 2, .55], [84, 220, 1.5, Math.PI / 2, .5], [84, 320, 2.55, Math.PI / 2, .55], [590, 120, 2.35, -Math.PI / 2, .5], [590, 280, 1.8, -Math.PI / 2, .52], [240, 240, .42, -.3, .55], [400, 310, .4, .2, .45], [110, 340, .45, .3, .5], [190, 330, 1.8, -.2, .5], [540, 340, .5, -.25, .48], [340, 170, 2.95, 0, .45], [450, 230, 2.95, 0, .5], [260, 300, .55, .4, .6], [560, 170, 2.4, -Math.PI / 2, .45], [90, 170, 1.2, Math.PI / 2, .5], [430, 350, 1.25, .2, .48], [330, 96, .85, 0, .6], [160, 62, .95, 0, .44]];
      eyeDefs.forEach((ed, i) => { const e = makeEye(); const isCeil = ed[2] > 2.9; e.position.set(X(ed[0]), base + ed[2], Z(ed[1])); e.rotation.y = ed[3]; if (isCeil) e.rotation.x = Math.PI / 2; else if (ed[2] < .7) e.rotation.x = -.8; e.scale.setScalar(ed[4]); group.add(e); dyn.eyes.push({ group: e, phase: i * 1.9, baseY: base + ed[2], dir: 'wall' }); });
      // 1082 空房（应月旧邻/明美家）
      mkBoxes(group, [[X(760), Z(110), .8, .55, .65, .15], [X(820), Z(290), 1.15, .48, .75, -.25]]); const ob = lg(group, 8, 900, 160, 0, 0); mkBed(ob, 2.1, 3.1, 0x5f6670, 0xb5b4aa); const od = lg(group, 8, 1010, 60, 0, 0); mkCabinet(od, 2.3, 1.9, .6, lam(0x34373f), 2); mkDoll(group, X(870), base, Z(110), 1.0, 0x6f7684, 0x35343d); mkDoll(group, X(930), base + .52, Z(300), .72, 0x7e5e6f, 0x2d252d); mkPlush(group, X(900), .03, Z(120), .8, 0x857f8e, 51);
      const ph = lg(group, 8, 1040, 70, 1.75, -Math.PI / 2); box(ph, .78, .62, .05, lam(0xc4b394), 0, 0, 0); for (let i = 0; i < 4; i++) sph(ph, .075, lam(0xa99d8a), -.24 + i * .16, .02, .04, 1, 1.2, .3);
    }
    if (f === 7) {
      // 1074 镜屋
      const mir = new T.Group(); mir.position.set(X(360), base, Z(100)); group.add(mir);
      box(mir, 2.0, .2, .7, lam(0x3e2f25), 0, .1, 0); box(mir, 1.72, 2.28, .14, lam(0x8a7050), 0, 1.32, 0); box(mir, 1.8, .11, .2, lam(0x684f36), 0, 2.48, 0); box(mir, 1.8, .11, .2, lam(0x684f36), 0, .21, 0);
      const mirrorMat = new T.MeshPhongMaterial({ color: 0x0b1621, emissive: 0x03070d, specular: 0x22394c, shininess: 150 }); const mplane = new T.Mesh(new T.PlaneGeometry(1.5, 2.05), mirrorMat); mplane.position.set(0, 1.34, .08); mir.add(mplane);
      // 镜中淡影
      const refl = new T.Group(); refl.position.set(0, 1.34, .089); const rm = new T.MeshBasicMaterial({ color: 0xb9d0de, transparent: true, opacity: .22, depthWrite: false }); const rh = sph(refl, .17, rm, 0, .35, 0, .9, 1.15, .1); const rb = cyl(refl, .2, .3, .95, rm, 0, -.22, 0, 10); refl.visible = false; mir.add(refl); dyn.mirrorFig = refl; dyn.mirrorMat = mirrorMat; dyn.mirror = mir;
      signAt(group, 7, { text: '擅 动 者 死', size: 92, w: 620, h: 120, bg: 'rgba(20,6,8,.72)', color: 'rgba(195,60,54,.9)', border: false, mw: 1.42, mh: .28 }, 360, 100.4, .6, 1.42, .28, 0);
      const cg = lg(group, 7, 150, 68, 0, 0); mkCabinet(cg, 2.7, 1.0, .62, lam(0x332f3c), 2); for (let i = 0; i < 4; i++) mkDoll(cg, -.9 + i * .58, 1.02, .05, 1.0, [0x8b5f66, 0x6e7188, 0x9d8564, 0x81596c][i], 0x1a1318);
      const carpet = floorPlane(group, M(370), M(210), floorMat('carpetRed', M(370), M(210), 1.3), X(360), base + .025, Z(165)); const coldSp = glowAt(group, 7, 360, 185, 2.62, 0x7f9fc8, 1.5, .12); dyn.mirrorGlow = coldSp;
      // 1072 空房：墙皮剥落的涂鸦
      const gw = new T.Group(); gw.position.set(X(930), base + 1.78, Z(41)); const canv = canvasTex(512, 360, (c, w, h) => { c.fillStyle = '#7a7b6f'; c.fillRect(0, 0, w, h); const r = mulberry(7172); for (let i = 0; i < 20; i++) { c.fillStyle = 'rgba(40,42,40,.28)'; c.beginPath(); c.ellipse(r() * w, r() * h, 12 + r() * 50, 8 + r() * 30, r() * 3, 0, Math.PI * 2); c.fill(); } c.strokeStyle = '#7a2424'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(80, 260); c.lineTo(120, 120); c.lineTo(155, 200); c.lineTo(200, 100); c.lineTo(230, 240); c.stroke(); c.beginPath(); c.arc(135, 125, 20, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(212, 130, 22, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(150, 170); c.lineTo(200, 270); c.lineTo(280, 220); c.lineTo(330, 280); c.stroke(); c.fillStyle = 'rgba(60,32,26,.55)'; for (let i = 0; i < 5; i++) c.fillRect(300 + r() * 150, 80 + r() * 210, 50 + r() * 40, 4 + r() * 3); }); const gmat = new T.MeshBasicMaterial({ map: canv, transparent: true, opacity: .55 }); const gplane = new T.Mesh(new T.PlaneGeometry(4.6, 3.0), gmat); gw.add(gplane); group.add(gw);
      mkBoxes(group, [[X(770), Z(170), .9, .7, .8, .3], [X(1030), Z(300), 1.2, .6, .8, -.2]]);
    }
    if (f === 6) {
      // 1064 外来者巢穴
      const sf = lg(group, 6, 230, 72, 0, 0); mkSofa(sf, 3.7, 0x3d3239, 0x50353d); sf.rotation.z = .06;
      for (let i = 0; i < 9; i++) sph(group, .34 + hash(i, 6) * .18, lam(i % 2 ? 0x141920 : 0x20212a), X(390 + (i % 5) * 34), base + .26 + Math.floor(i / 5) * .34, Z(80 + (i % 3) * 42 + (i > 4 ? 30 : 0)), 1.1, 1.05, 1);
      // 枯花盆红绳铜铃
      const pot = lg(group, 6, 530, 112, 0, 0); cyl(pot, .27, .2, .5, lam(0x443432), 0, .25, 0, 12); cyl(pot, .22, .22, .06, lam(0x1b1715), 0, .5, 0, 12); for (let i = 0; i < 4; i++) { const tw = cyl(pot, .018, .014, .7, lam(0x3b2c20), -.08 + i * .06, .82, (i % 2) * .06, 5); tw.rotation.z = (i - 1.5) * .25; } for (let i = 0; i < 3; i++) { const bell = cyl(pot, .055, .085, .14, lam(0xb18a45), -.24 + i * .23, .78 + (i % 2) * .1, .12, 10); const ring = new T.Mesh(new T.TorusGeometry(.07, .013, 6, 16), lam(0x7d2a2b)); ring.position.set(-.24 + i * .23, .86 + (i % 2) * .1, .12); pot.add(ring); }
      // 床垫、木架
      const mat = lg(group, 6, 150, 230, 0, 0); box(mat, 3.0, .22, 4.2, lam(0x30292d), 0, .16, 0); box(mat, 2.82, .16, 4.02, lam(0x51464a), 0, .34, 0); for (let i = 0; i < 4; i++) box(mat, .04, .3, 4.05, lam(0x1d1a1d), -1.2 + i * .8, .42, 0);
      const drop = lg(group, 6, 1080, 200, 0, 0); box(drop, 1.5, 2.55, .22, lam(0x080a0e), 0, 1.3, 0); box(drop, 1.7, .22, .3, lam(0x2b333b), 0, 2.58, 0); for (let i = 0; i < 4; i++) box(drop, .05, 2.5, .05, lam(0x1d2229), -.6 + i * .4, 1.3, .06);
      // 虫楼藏在门洞里的黑影
      const cl = new T.Group(); cl.position.set(X(546), base, Z(78)); const cm = lam(0x080b10); sph(cl, .52, cm, 0, 2.55, 0, 1, 1.35, .75); sph(cl, .33, cm, 0, 3.28, .06, .92, 1.08, .86); for (const sx of [-.18, .18]) sph(cl, .036, bas(0xd2e0d5), sx, 3.36, .32, 1.2, .7, .35); for (const sx of [-.55, .55]) { const arm = cyl(cl, .12, .075, 2.1, cm, sx, 1.4, .02, 7); arm.rotation.z = sx * .16; } group.add(cl); dyn.chonglou = cl;
      // 1062 药与蛹
      const med = lg(group, 6, 880, 72, 0, 0); mkTable(med, 3.7, 1.25, .92, lam(0x36454a)); for (let i = 0; i < 6; i++) { const syr = new T.Group(); syr.position.set(-1.45 + i * .36, 1.0, .05 + (i % 2) * .18); cyl(syr, .025, .025, .26, bas(0xd8d2c0), 0, .13, 0, 6); box(syr, .015, .12, .015, bas(0x9eafb2), 0, .31, 0); sph(syr, .04, bas(i % 2 ? 0x8ab8b5 : 0xa3484e), 0, .13, 0, .7, 1.8, .7); med.add(syr); }
      for (let i = 0; i < 4; i++) { cyl(med, .055, .055, .2, lam([0x6a8f8b, 0xb16a60, 0xd0b783, 0x7f9da8][i], { transparent: true, opacity: .72 }), -1.4 + i * .34, 1.05, -.32, 8); }
      const iv = new T.Group(); iv.position.set(X(985), base, Z(140)); cyl(iv, .025, .03, 2.65, lam(0x8e9da1), 0, 1.32, 0, 6); box(iv, .75, .04, .05, lam(0x8e9da1), .18, 2.5, 0); sph(iv, .13, lamTrans(0x8f2733, .68), .36, 2.22, 0, .78, 1.3, .55); cyl(iv, .008, .008, .35, lam(0xb7c1bd), .36, 2.52, 0, 4); group.add(iv);
      const shelf = lg(group, 6, 965, 310, 0, Math.PI / 2); mkShelf(shelf, 2.2, 2.05, .42, lam(0x3a494d), 3);
      // 蛹
      const pu = new T.Group(); pu.position.set(X(840), base + .26, Z(240)); const pm = new T.MeshPhongMaterial({ color: 0x5f4c55, transparent: true, opacity: .82, shininess: 100, specular: 0xa6c4cb }); sph(pu, .38, pm, 0, .1, 0, .85, 1.35, .8); sph(pu, .2, bas(0x141118), 0, .16, .08, .85, 1.1, .75); for (let i = 0; i < 3; i++) { const v = new T.Mesh(new T.TorusGeometry(.28, .013, 5, 16), bas(0x8e3b48, { transparent: true, opacity: .6 })); v.rotation.x = .8 + i * .55; v.position.set(0, .05, 0); pu.add(v); } group.add(pu);
      // 针筒男
      const nm = makePerson('huangying'); // 借用瘦高人形，染成灰青并加针筒
      nm.traverse(o => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.multiplyScalar(.35); o.material.color.r *= .8; } });
      nm.position.set(X(1010), base, Z(280)); nm.scale.setScalar(.95); const scr = box(nm, .035, .035, .48, bas(0xd1dedd), .31, .95, .22); scr.rotation.x = .7; for (let i = 0; i < 4; i++) box(group, .3, .06, .2, lam(0x1a2227), X(940 + (i % 2) * 38), base + .03, Z(190 + i * 22));
      group.add(nm); dyn.needleMan = nm;
    }
    if (f === 5) {
      // 1052 徐琴的房间
      const sh = lg(group, 5, 150, 64, 0, 0); mkCabinet(sh, 3.1, 1.0, .64, lam(0x302028), 2); for (let i = 0; i < 7; i++) { const kx = -.72 + i * .24; const bl = box(sh, .036, .58, .018, lam(0xc5cdca), kx, 1.32 + (i % 2) * .06, .08); bl.rotation.z = (i - 3) * .06; box(sh, .07, .2, .03, lam(0x2c1a18), kx, 1.63 + (i % 2) * .06, .08); }
      const stove = lg(group, 5, 132, 338, 0, 0); box(stove, 2.2, .88, 1.75, lam(0x3a282d), 0, .44, 0); box(stove, 2.3, .08, 1.85, lam(0x513b42), 0, .92, 0); for (let i = 0; i < 2; i++) { cyl(stove, .26, .26, .03, lam(0x171316), -.5 + i * 1.0, .97, .08, 18); cyl(stove, .17, .17, .2, lam(0x857e78), -.5 + i * 1.0, 1.08, .08, 14); } cyl(stove, .035, .04, .75, lam(0x8e989a), .78, 1.28, -.5, 8); sph(stove, .17, lam(0x1a1719), .78, 1.3, -.34, 1.2, .55, 1.5);
      const table = lg(group, 5, 330, 260, 0, 0); mkTable(table, 4.25, 1.95, .8, lam(0x3f252c), 0x6b2530); mkCandle(table, -1.7, .86, -.35, 0xf0444b, dyn); mkCandle(table, 1.55, .86, -.3, 0xf0444b, dyn); mkCandle(table, -1.42, .86, .38, 0xf0444b, dyn);
      // 银盖餐盘、碗碟、猪心
      cyl(table, .36, .36, .035, lam(0x8e9795), .05, .89, 0, 20); sph(table, .27, lam(0xbfc7c4), .05, .96, 0, 1.3, .72, 1.2); sph(table, .06, lam(0xb8a071), .05, 1.17, 0, 1, 1, 1);
      for (let i = 0; i < 4; i++) { cyl(table, .21, .18, .045, lam(0xd0c5b0), -1.55 + i * .95, .9, .55 + (i % 2) * .18, 16); sph(table, .12, lam(0x73312f), -1.55 + i * .95, .95, .55 + (i % 2) * .18, 1.15, .5, 1); }
      box(table, .9, .06, .46, lam(0x4d2a27), .76, .88, -.55, .15); cyl(table, .05, .05, .2, lam(0xd6d2c3), -1.85, .98, .15, 8); cyl(table, .035, .035, .22, lam(0xd6d2c3), 1.8, .97, .1, 8);
      for (const [cx, cz, ry] of [[-2.25, .6, 1.2], [2.25, .6, -1.2], [-2.2, -.6, 2.0], [2.2, -.6, 1.1]]) { const ch = lg(table, 5, 330 + cx / S, 260 + cz / S, 0, 0); ch.position.set(cx, 0, cz); ch.rotation.y = ry; mkChair(ch); }
      // 冰箱、墙上的照片、头发、人偶
      const fr = lg(group, 5, 520, 68, 0, 0); box(fr, 1.9, 2.3, .95, lam(0x392c35), 0, 1.15, 0); box(fr, 1.76, 1.24, .04, lam(0x52404e), 0, 1.62, .49); box(fr, 1.76, 1.04, .04, lam(0x473647), 0, .56, .49); box(fr, .05, .55, .05, lam(0xc2b39d), .72, 1.5, .53); box(fr, .05, .55, .05, lam(0xc2b39d), .72, .6, .53); for (let i = 0; i < 4; i++) { box(fr, .22, .28, .01, lam(0xcfc6b0), -.5 + i * .34, 1.7 + (i % 2) * .1, .52, (i - 1.5) * .1); }
      const ph = lg(group, 5, 150, 165, 1.7, Math.PI / 2); box(ph, 1.8, .8, .05, lam(0x2d1d21), 0, 0, 0); for (let i = 0; i < 4; i++) { box(ph, .33, .52, .025, lam(0xcdbfa8), -.6 + i * .4, 0, .04); sph(ph, .09, lam(0x988b7d), -.6 + i * .4, .08, .055, 1, 1.15, .25); for (let k = 0; k < 3; k++) box(ph, .23, .018, .012, lam(0x8e2228), -.6 + i * .4, .12 - k * .08, .064, (k - 1) * .25); }
      for (let i = 0; i < 6; i++) { const hx = X(488 + i * 15), hz = Z(120 + (i % 2) * 14); for (let k = 0; k < 5; k++) { const h = box(group, .012, .65 + hash(i + k, 4) * .6, .012, lam(0x24171c), hx + (hash(i + k, 5) - .5) * .1, base + 1.75 - .25 * Math.abs(k - 2), hz + (hash(i + k, 6) - .5) * .05); h.rotation.z = (hash(i + k, 7) - .5) * .35; } }
      mkDoll(group, X(128), base + 1.78, Z(44), 1.25, 0x6d2433, 0x1d1218); mkDoll(group, X(190), base + 1.78, Z(44), 1.1, 0x8b3b4b, 0x2c1e24); mkDoll(group, X(234), base + 1.78, Z(44), .9, 0x472139, 0x1a1218);
      const redSp = glowAt(group, 5, 330, 245, 1.95, 0xff6b60, 4.4, .3); dyn.redGlow = redSp;
      // 1051 吃人的房间（极黑，只有猩红双眼与触须）
      const dk = new T.Group(); dk.position.set(X(890), base + 1.6, Z(215)); const black = lam(0x050508); sph(dk, 1.16, black, -.15, .05, -.5, 1, .82, 1.0); sph(dk, .8, black, .6, -.1, -.3, 1, .9, .9);
      for (let i = 0; i < 10; i++) { const tb = cyl(dk, .05, .15 + hash(i, 3) * .08, 2.8 + hash(i, 4) * 2.2, black, -1.8 + i * .4, -.1 + (hash(i, 5) - .5) * .8, -.6 + (i % 3) * .15, 7); tb.rotation.z = 1.05 + (hash(i, 6) - .5) * .8; tb.rotation.x = (hash(i, 7) - .5) * .8; }
      for (let i = 0; i < 4; i++) { sph(dk, .67, black, -2.0 + i * 0.2, -1.25 + (i % 2) * .15, .95, 1, .4, 1.1); } group.add(dk); dyn.darkMass = dk;
      const eyeMat = new T.MeshBasicMaterial({ color: 0xe7393f, toneMapped: false }); const e1 = sph(group, .075, eyeMat, X(856), base + 1.64, Z(243), 1.35, .7, .55), e2 = sph(group, .075, eyeMat, X(926), base + 1.62, Z(243), 1.35, .7, .55); const p1 = sph(group, .03, bas(0x1a0406), X(856), base + 1.64, Z(247), 1, 1.25, .4), p2 = sph(group, .03, bas(0x1a0406), X(926), base + 1.62, Z(247), 1, 1.25, .4);
      const eyeGlow = glowAt(group, 5, 891, 245, 1.64, 0xff3b3b, 2.2, .4); dyn.darkEyesGlow = eyeGlow; dyn.darkEyeBalls = [e1, e2, p1, p2];
      for (let i = 0; i < 5; i++) { const pl = lg(group, 5, 830 + i * 36, 325 + (i % 2) * 15, 0, 0); cyl(pl, .26, .2, .03, lam(0x26272c), 0, .03, 0, 16); cyl(pl, .16, .16, .02, lam(0x0b0c10), 0, .05, 0, 16); }
      for (let i = 0; i < 5; i++) { const bl = sph(group, .07 + hash(i, 8) * .06, lam(0x4b1c22), X(780 + hash(i, 9) * 250), base + .13, Z(300 + hash(i, 10) * 50), 1.4, .6, 1); }
      const sh51 = lg(group, 5, 1075, 70, 0, 0); mkCabinet(sh51, 2.2, 2.0, .68, lam(0x20161b), 2);
    }
    if (f === 4) {
      // 1044 韩非的凶宅
      const tv = lg(group, 4, 195, 68, 0, 0); box(tv, 2.7, .62, .62, lam(0x3b322b), 0, .31, 0);
      const tvUnit = lg(group, 4, 195, 68, .62, 0); const screen = mkTV(tvUnit, { sw: 1.2, sh: .66 }); dyn.tvMat = screen.material; const tvBoxSp = glowAt(group, 4, 195, 76, 1.28, 0x77c4de, 2.5, .3); dyn.tvGlow = tvBoxSp;
      const sf = lg(group, 4, 345, 86, 0, 0); mkSofa(sf, 2.95, 0x3e3b48, 0x56515f);
      const cof = lg(group, 4, 345, 182, 0, 0); mkTable(cof, 1.5, .8, .4, lam(0x2c221c)); box(cof, .44, .035, .3, lam(0xc4b28e), -.2, .45, .05, .14); box(cof, .38, .06, .28, lam(0x9e2733), .25, .465, -.05, -.2);
      // 卫生间凹间：瓷砖地、半墙、镜子、洗手池
      floorAt(group, 4, 482, 590, 40, 130, floorMat('tileDirty', M(108), M(130), .7), .02);
      const div = fb(group, 4, 476, 108, 12, 130, 2.6, lam(0x5d686c, { transparent: true, opacity: .72 }), 0); div.material.side = T.DoubleSide;
      box(group, 1.45, 2.3, .08, lam(0x4b565b), X(536), base + 1.56, Z(41)); box(group, 1.25, 1.75, .05, new T.MeshPhongMaterial({ color: 0x648a96, emissive: 0x18333e, specular: 0x3f5a67, shininess: 38 }), X(536), base + 1.6, Z(45.5)); box(group, 1.55, .08, .09, lam(0x2e3337), X(536), base + .42, Z(42)); box(group, 1.65, .13, .55, lam(0xbfc5c0), X(536), base + .82, Z(78)); box(group, 1.2, .07, .38, lam(0x5e6b6e), X(536), base + .89, Z(79)); cyl(group, .03, .03, .24, lam(0xaeb6b2), X(570), base + 1.04, Z(78), 8);
      const bathSp = glowAt(group, 4, 536, 70, 1.55, 0x8ecfe0, 1.8, .28); dyn.bathGlow = bathSp;
      // 厨房台面
      const kit = lg(group, 4, 145, 346, 0, 0); box(kit, 3.0, .88, 1.75, lam(0x3a322c), 0, .44, 0); box(kit, 3.1, .08, 1.86, lam(0x5a5045), 0, .92, 0); for (const sx of [-.6, .25]) { cyl(kit, .24, .24, .025, lam(0x1d1a19), sx, .975, .05, 16); } cyl(kit, .27, .24, .24, lam(0x8c8174), -.6, 1.08, .05, 16); cyl(kit, .04, .04, .5, lam(0x99a4a5), -.82, 1.12, .38, 8); box(kit, .52, .035, .34, lam(0x64503c), .7, .975, .05, .1); const kn = box(kit, .04, .025, .38, lam(0xc7d2d2), .78, 1.0, .1, .1); box(kit, .04, .04, .16, lam(0x2a1c16), .68, .995, -.04, .5);
      const bed = lg(group, 4, 410, 290, 0, 0); mkBed(bed, 3.05, 2.05, 0x833639, 0xd5c7b5, 0x382921);
      // 床头柜与电子钟、头盔小桌、黑盒桌
      const nstand = lg(group, 4, 335, 296, 0, 0); box(nstand, .62, .48, .58, lam(0x3d312a), 0, .24, 0); const clk = signMesh({ text: '00:00', size: 62, w: 170, h: 80, bg: '#080d12', color: '#8fd8cc', border: 'rgba(140,200,200,.35)', mw: .42, mh: .2 }); clk.position.set(0, .6, .05); clk.rotation.x = -.3; nstand.add(clk);
      const tray = dyn.tray = new T.Group(); nstand.add(tray);
      box(tray, .56, .035, .4, lam(0x755036), 0, .26, .09);
      box(tray, .57, .18, .035, lam(0x69462e), 0, .33, .30);
      sph(tray, .032, lam(0xcfad70), 0, .33, .34);
      dyn.print = box(tray, .25, .009, .18, bas(0xffedc0), 0, .286, .13, -.16);
      dyn.readLamp = glowAt(group, 4, 335, 300, .82, 0xffc579, 1.45, .46);
      const hsl = lg(group, 4, 278, 342, 0, 0); box(hsl, .55, .5, .5, lam(0x322c28), 0, .25, 0); sph(hsl, .25, lam(0x70777c), 0, .66, 0, 1, .78, .95); box(hsl, .25, .09, .06, new T.MeshBasicMaterial({ color: 0x8fc9d8, toneMapped: false }), 0, .69, .225); const hgl = glowAt(group, 4, 278, 342, .72, 0x8fc9d8, .9, .24); dyn.helmetGlow = hgl;
      const bx = lg(group, 4, 515, 292, 0, 0); box(bx, .68, .44, .55, lam(0x3b302a), 0, .22, 0); box(bx, .32, .26, .3, lam(0x0c0d11), 0, .58, 0); box(bx, .33, .03, .31, lam(0xc7a465), 0, .45, 0); box(bx, .03, .26, .31, lam(0xc7a465), .16, .58, 0); sph(bx, .025, bas(0xe1bb77), 0, .58, .16); const bsp = glowAt(group, 4, 515, 292, .72, 0xe3bb77, .85, .22); dyn.boxGlow = bsp;
      // 最深处的卧室门（北墙）
      const dr = lg(group, 4, 445, 43.2, 0, 0); box(dr, 1.55, 2.25, .12, lam(0x2f221d), 0, 1.14, 0); box(dr, 1.38, 2.1, .08, lam(0x4b3428), 0, 1.1, .06); box(dr, .05, .14, .06, lam(0xb19864), .5, 1.08, .12); for (let i = 0; i < 5; i++) { const sc = box(dr, .015, .42 + (i % 2) * .28, .015, lam(0x231612), -.44 + i * .19, 1.28 + (i % 3) * .1, .115, 0); sc.rotation.z = (i - 2) * .08; }
      const seam = new T.Mesh(new T.PlaneGeometry(1.35, 2.02), new T.MeshBasicMaterial({ color: 0x8f1f27, transparent: true, opacity: .0, blending: T.AdditiveBlending, depthWrite: false })); seam.position.set(0, 1.1, .125); dr.add(seam); dyn.deepSeam = seam;
      signAt(group, 4, { text: '最深处的卧室', size: 42, w: 360, h: 68, bg: 'rgba(8,8,10,.8)', color: 'rgba(215,195,170,.75)', border: false, mw: 1.4, mh: .24 }, 445, 43, 2.48, 1.4, .24, 0);
      // 墙上的污渍与角落
      stainWall(group, 4, 100, 384, 1.2, 1.6, 1.5, -Math.PI / 2, stainMats.red); stainWall(group, 4, 300, 43.4, 1.7, 1.2, 2.3, 0, stainMats.dark);
      // 窗/日历
      box(group, 1.6, 1.5, .07, lam(0x15191e), X(565), base + 1.85, Z(40.6)); box(group, 1.45, 1.35, .04, lam(0x0d1721), X(565), base + 1.85, Z(41)); box(group, .04, 1.36, .05, lam(0x2f353a), X(565), base + 1.85, Z(41.06)); box(group, 1.46, .04, .05, lam(0x2f353a), X(565), base + 1.85, Z(41.06));
      // 1041 空置房
      const cov = lg(group, 4, 800, 110, 0, 0); box(cov, 2.0, .8, 1.1, lam(0x5b5d5d), 0, .4, 0); box(cov, 2.1, .22, 1.2, lam(0x7b7770), 0, .84, 0); mkBoxes(group, [[X(800), Z(268), 1.05, .62, .75, .2], [X(920), Z(320), .85, .45, .7, -.25], [X(760), Z(300), .65, .52, .6, .1]]); const ob2 = lg(group, 4, 960, 150, 0, 0); mkBed(ob2, 2.5, 3.4, 0x4b4d59, 0xa7a6a0); // 墙上黑树与无头小人
      const draw = canvasTex(512, 360, (c, w, h) => { c.fillStyle = '#c9b99f'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(33,28,26,.85)'; c.lineWidth = 14; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { const bx = 80 + i * 100; c.beginPath(); c.moveTo(bx, 320); c.lineTo(bx, 180); c.stroke(); c.fillStyle = 'rgba(28,26,24,.84)'; c.beginPath(); c.arc(bx, 136, 56, 0, Math.PI * 2); c.fill(); } c.fillStyle = 'rgba(25,22,20,.9)'; c.fillRect(146, 220, 200, 110); c.beginPath(); c.moveTo(130, 220); c.lineTo(245, 150); c.lineTo(365, 220); c.closePath(); c.fill(); for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(60 + i * 100, 340, 13, 0, Math.PI * 2); c.fill(); c.fillRect(55 + i * 100, 352, 11, 38); } c.fillStyle = '#7a2b2a'; c.font = '700 38px "KaiTi",serif'; c.fillText('新 家', 210, 60); }); const dm = new T.Mesh(new T.PlaneGeometry(2.5, 1.75), new T.MeshLambertMaterial({ map: draw })); dm.position.set(X(860), base + 1.8, Z(40.55)); group.add(dm);
      // 家人（七位室友 + 小八）：暖色半透明魂影
      const fam = new T.Group(); fam.position.set(X(300), base, Z(205)); const defs = [[-1.5, 0, 0x9c7e92, 1.66], [-.9, .25, 0xc4a476, 1.68], [-.3, -.1, 0x8c9cae, 1.72], [.3, .22, 0xb27977, 1.64], [.9, -.15, 0xa89676, 1.7], [1.5, .18, 0x8ba0a4, 1.65], [-1.15, -.65, 0xb98b70, 1.62], [.05, -.55, 0xd4a1b5, 1.08]];
      defs.forEach((d, i) => {
        const pg = new T.Group(); pg.position.set(d[0], 0, d[1]); const mat = new T.MeshBasicMaterial({ color: d[2], transparent: true, opacity: i === 7 ? .92 : .78, depthWrite: false, toneMapped: false });
        const ht = d[3], child = i === 7; sph(pg, .15, mat, 0, ht - .13, 0, 1, 1.05, .92); cyl(pg, child ? .11 : .19, child ? .19 : .25, ht * .52, mat, 0, ht * .48, 0, 10); cyl(pg, .045, .04, ht * .32, mat, -.225, ht * .42, 0, 6); cyl(pg, .045, .04, ht * .32, mat, .225, ht * .42, 0, 6); if (child) { cyl(pg, .2, .26, .38, mat, 0, ht * .23, 0, 10); sph(pg, .16, new T.MeshBasicMaterial({ color: 0x1a1318, transparent: true, opacity: .85 }), 0, ht - .03, -.03, 1, .9, 1); }
        fam.add(pg);
      }); const famSp = glowSprite(0xffc789, 5.2, .26); famSp.position.set(0, 1.5, .2); fam.add(famSp); fam.visible = false; group.add(fam); dyn.family = fam;
    }
    if (f === 3) {
      // 1031 孟诗家
      const table = lg(group, 3, 310, 260, 0, 0); mkTable(table, 2.9, 1.75, .78, lam(0x4f3d2e), 0x76624d); mkCandle(table, -.95, .82, -.3, 0xf0a45a, dyn); mkCandle(table, .95, .82, -.3, 0xf0a45a, dyn); mkChair(lg(group, 3, 200, 260, 0, -Math.PI / 2)); mkChair(lg(group, 3, 420, 260, 0, Math.PI / 2));
      for (let i = 0; i < 5; i++) { cyl(table, .17, .14, .04, lam(0xcdc3b0), -.95 + i * .47, .85, .18 + (i % 2) * .28, 14); for (let k = 0; k < 4; k++) sph(table, .04, lam(0xdccbb2), -.95 + i * .47 + (hash(i * 4 + k, 3) - .5) * .18, .9, .18 + (i % 2) * .28 + (hash(i * 4 + k, 5) - .5) * .16, 1.2, .75, 1); }
      cyl(table, .045, .05, .2, lam(0x807a6e), 1.2, .93, .25, 8);
      const counter = lg(group, 3, 140, 68, 0, 0); box(counter, 2.25, .88, .95, lam(0x45392e), 0, .44, 0); box(counter, 2.34, .08, 1.04, lam(0x6a5a4d), 0, .92, 0); cyl(counter, .24, .24, .03, lam(0x1c1917), -.55, .97, .0, 16); cyl(counter, .22, .19, .22, lam(0x7c8788), -.55, 1.07, 0, 12); cyl(counter, .16, .16, .16, lam(0x50595a), .42, 1.04, .06, 12); box(counter, .022, .03, .05, lam(0x686f6f), .58, 1.06, .06);
      // 电闸/保险丝盒（西墙）
      const fuse = lg(group, 3, 82.5, 108, 1.56, Math.PI / 2); box(fuse, .62, .72, .16, lam(0x686c6d), 0, 0, 0); box(fuse, .5, .56, .05, lam(0x21272a), 0, 0, .1); for (let i = 0; i < 3; i++) { box(fuse, .09, .19, .05, lam(i === 1 ? 0xcb4d47 : 0x50595c), -.15 + i * .15, .04 + (i === 1 ? .06 : 0), .15); } const fuseGlow = glowAt(group, 3, 90, 108, 1.6, 0xffb87a, .95, .28); dyn.fuseGlow = fuseGlow;
      // 上锁卧室 / 冰柜
      const ld = lg(group, 3, 495, 43, 0, 0); box(ld, 1.45, 2.2, .12, lam(0x32251e), 0, 1.12, 0); box(ld, 1.28, 2.06, .08, lam(0x4d382b), 0, 1.09, .06); box(ld, .07, .18, .07, lam(0xb7a16e), .48, 1.04, .13); box(ld, .18, .23, .05, lam(0x9c8e6e), -.05, 1.02, .13); signAt(group, 3, { text: '上 锁 的 卧 室', size: 40, w: 420, h: 66, bg: 'rgba(10,8,7,.82)', color: 'rgba(220,195,155,.7)', border: false, mw: 1.55, mh: .24 }, 495, 43.2, 2.46, 1.55, .24, 0);
      const fr = lg(group, 3, 545, 96, 0, 0); box(fr, 1.85, .92, 1.05, lam(0x555d60), 0, .46, 0); box(fr, 1.96, .12, 1.16, lam(0x343b3d), 0, .98, 0); box(fr, 2.25, .08, 1.3, lam(0x141317), 0, 1.08, 0); box(fr, 2.1, 1.12, .07, lam(0x1a181d), 0, .6, .57); for (let i = 0; i < 4; i++) box(fr, .25, .14, .03, lam(0x514b47), -.7 + i * .46, .88, .61); box(fr, .06, .28, .06, lam(0xb5a078), .55, .7, .62); const frost = glowAt(group, 3, 545, 96, .95, 0x8ed3de, 1.6, .28); frost.visible = false; dyn.frostGlow = frost;
      // 家庭照、窗帘、小灶台、冰箱
      const ph = lg(group, 3, 260, 44, 1.7, 0); box(ph, 1.1, .78, .05, lam(0x4a3626), 0, 0, 0); box(ph, .92, .61, .035, lam(0xc4b392), 0, 0, .04); for (let i = 0; i < 4; i++) sph(ph, .089, lam(0xa19183), -.3 + i * .2, -.04 + (i > 1 ? -.17 : 0), .066, 1, 1.15, .3);
      const fr3 = lg(group, 3, 86, 340, 0, 0); box(fr3, 1.25, 1.9, .8, lam(0x4c4f51), 0, .95, 0); box(fr3, 1.1, .06, .05, lam(0x9da3a0), .25, 1.35, .42);
      const rug3 = floorPlane(group, M(290), M(200), floorMat('carpetRed', M(290), M(200), 1.0), X(310), base + .024, Z(260));
      const warm = glowAt(group, 3, 310, 255, 1.8, 0xffbd7a, 3.8, .28); dyn.warmGlow = warm;
      // 1034 哭的房间
      const rd = new T.Group(); rd.position.set(X(955), base, Z(160)); group.add(rd);
      const tor = mulberry(1034); for (let i = 0; i < 26; i++) { const t = talismanOn(group, 3, 710 + tor() * 370, 44 + tor() * 10, .6 + tor() * 2.1, 0, 0, .8 + tor() * .3); if (i % 3 === 0) t.position.x = X(690.5); }
      for (let i = 0; i < 9; i++) { const t = talismanOn(group, 3, 800 + tor() * 260, 300 + tor() * 80, .03 + tor() * .03, tor() * 2, -Math.PI / 2 + (tor() - .5) * .5, .9); }
      for (let i = 0; i < 16; i++) { const t = talismanOn(group, 3, 693 + (i % 3) * 4, 60 + i * 17, .6 + (i % 3) * .6, Math.PI / 2, 0, .8); }
      for (let i = 0; i < 70; i++) sph(group, .018 + tor() * .015, bas(0xd8cfb8), X(720 + tor() * 350), base + .03, Z(190 + tor() * 180), 1.4, .25, 1.4);
      for (let i = 0; i < 8; i++) paperDoll(group, 3, 790 + i * 37 + (i % 2) * 8, 295 + (i % 3) * 30, .29, (tor() - .5) * .8);
      // 灵坛
      const altar = lg(group, 3, 970, 68, 0, 0); box(altar, 2.0, .92, .72, lam(0x3c1f21), 0, .46, 0); box(altar, 2.1, .07, .84, lam(0x6d2a2e), 0, .95, 0); box(altar, .47, .59, .07, lam(0x27222a), 0, 1.25, -.02);
      const tablet = signMesh({ text: '哭', size: 92, w: 128, h: 160, bg: 'rgba(18,14,19,.92)', color: '#e3c6a5', border: 'rgba(190,165,130,.45)', mw: .25, mh: .31 }); tablet.position.set(0, 1.29, .045); altar.add(tablet);
      mkCandle(altar, -.66, .98, .1, 0xe14b43, dyn); mkCandle(altar, .66, .98, .1, 0xe14b43, dyn); cyl(altar, .16, .13, .08, lam(0xd2c9b2), -.28, 1.02, .14, 12); sph(altar, .12, lam(0xd4ccb6), -.28, 1.07, .14, 1.2, .36, 1); cyl(altar, .16, .13, .08, lam(0xd2c9b2), .28, 1.02, .14, 12); sph(altar, .12, lam(0xd4ccb6), .28, 1.07, .14, 1.2, .36, 1);
      const kt = new T.Group(); kt.position.set(X(966), base + 1.2, Z(126)); const kmat = new T.MeshBasicMaterial({ color: 0x05050a, transparent: true, opacity: .78, depthWrite: false }); sph(kt, .38, kmat, 0, 0, 0, .9, 1.15, .65); for (let i = 0; i < 5; i++) { const tb = cyl(kt, .07, .14, 1.2 + hash(i, 5) * .5, kmat, -.48 + i * .24, -.15, .1, 6); tb.rotation.z = (i - 2) * .35; } group.add(kt); dyn.kuShadow = kt;
      // 封窗、碎柜、破床
      box(group, 1.9, 1.7, .09, lam(0x252229), X(890), base + 1.8, Z(41)); box(group, 1.72, 1.52, .05, lam(0x11141a), X(890), base + 1.8, Z(41.5)); for (let i = 0; i < 4; i++) box(group, 2.0, .12, .08, lam(0x3e3430), X(890), base + 1.15 + i * .42, Z(42.5), (i % 2 ? .1 : -.08)); talismanOn(group, 3, 850, 43.5, 2.1, 0, 0, 1.6); talismanOn(group, 3, 930, 43.5, 1.75, 0, 0, 1.5);
      const cb = lg(group, 3, 740, 68, 0, 0); mkCabinet(cb, 2.1, 1.9, .62, lam(0x2e2830), 2); const bx3 = lg(group, 3, 800, 160, 0, 0); box(bx3, 2.6, .38, 1.75, lam(0x30282d), 0, .19, 0); box(bx3, 2.4, .22, 1.6, lam(0x50404a), 0, .42, 0, .06); box(bx3, 1.0, .22, .7, lam(0xb8a891), .4, .62, .1, .2);
      const redSp = glowAt(group, 3, 965, 140, 1.55, 0xd44a4a, 3.3, .24); dyn.kuRedGlow = redSp;
      const kred = glowAt(group, 3, 965, 140, 1.2, 0x9c2428, 2.0, .2); dyn.kuRed2 = kred;
    }
    if (f === 2) {
      // 1021 储物间：纸箱、货架、旧玩具
      mkBoxes(group, [[X(280), Z(238), .95, .72, .8, .08], [X(342), Z(242), .86, .6, .75, -.12], [X(310), Z(248), .65, .46, .58, .2, .72], [X(400), Z(300), .8, .52, .65, .15], [X(130), Z(300), .72, .56, .65, -.1]]);
      const sh = lg(group, 2, 96, 170, 0, Math.PI / 2); mkShelf(sh, 2.7, 2.6, .45, lam(0x34383d), 4);
      const sh2 = lg(group, 2, 470, 80, 0, 0); mkCabinet(sh2, 2.5, 2.2, .65, lam(0x544434), 2);
      for (let i = 0; i < 6; i++) mkPlush(group, X(470 + i * 24), base + 2.25, Z(84), .75, [0x9a8663, 0x6a8085, 0x986d68][i % 3], i + 40);
      const bulb = lg(group, 2, 330, 195, 2.85, 0); cyl(bulb, .012, .012, .35, lam(0x1d2023), 0, .14, 0, 5); sph(bulb, .085, new T.MeshBasicMaterial({ color: 0xffe0a6, toneMapped: false }), 0, -.09, 0, 1, .8, 1); const bsp = glowAt(group, 2, 330, 195, 2.7, 0xffce8d, 2.4, .35); dyn.corridorWarm = bsp;
      // 1024 空房
      const ch = lg(group, 2, 780, 210, 0, 0); box(ch, .46, .05, .46, lam(0x51463c), 0, .24, 0); for (const sx of [-.18, .18]) for (const sz of [-.18, .18]) box(ch, .05, .25, .05, lam(0x2f2a26), sx, .12, sz); box(ch, .46, .5, .05, lam(0x51463c), 0, .49, -.2); ch.rotation.z = 1.32;
      mkBoxes(group, [[X(960), Z(100), .7, .45, .6, .3], [X(740), Z(320), .55, .4, .5, -.2]]);
      for (let i = 0; i < 6; i++) { const pp = plane(group, .25, .34, bas(0xd2c8b1, { transparent: true, opacity: .7 }), X(750 + hash(i, 4) * 250), base + .028, Z(240 + hash(i, 5) * 110), hash(i, 6) * 3, -Math.PI / 2); }
      // 走廊里的破椅子/垃圾
      const tc = lg(group, 2, 520, 470, 0, .4); mkChair(tc); tc.rotation.z = .35;
    }
    if (f === 1) {
      // 一楼门厅：铁门 / 邮箱 / 长椅 / 配电房
      const gate = new T.Group(); gate.position.set(X(330), base, Z(45)); group.add(gate);
      box(gate, M(420), .28, .32, lam(0x3e4a55), 0, 2.68, 0); box(gate, M(420), .16, .26, lam(0x2d3842), 0, .14, 0);
      for (let i = 0; i < 15; i++) { const bx = -M(200) + i * M(28); cyl(gate, .03, .03, 2.55, lam(0x4d5b65), bx, 1.42, 0, 7); sph(gate, .06, lam(0x63727c), bx, 2.72, 0, 1, 1.2, .6); }
      box(gate, M(420), .07, .09, lam(0x5b6973), 0, 1.05, .01); box(gate, M(420), .07, .09, lam(0x5b6973), 0, 2.15, .01);
      // 缠在门上的铁链与生锈的锁
      for (let i = 0; i < 9; i++) { const ring = new T.Mesh(new T.TorusGeometry(.085, .025, 6, 12), lam(0x645c4e)); ring.position.set(M(48) + (i % 2) * .07, 1.42 + (i - 4) * .1, .12 + (i % 2) * .03); ring.rotation.y = i % 2 ? .7 : -.5; ring.rotation.x = 1.0; gate.add(ring); }
      box(gate, .26, .3, .12, lam(0x7b6d51), M(48), 1.34, .2); const lockRing = new T.Mesh(new T.TorusGeometry(.1, .025, 6, 14), lam(0x514b3f)); lockRing.position.set(M(48), 1.54, .2); gate.add(lockRing);
      const lobbySign = signMesh({ text: '幸福小区 · 一号公寓', size: 64, w: 640, h: 98, bg: 'rgba(8,11,16,.92)', color: '#dbc08d', border: 'rgba(223,181,115,.55)', mw: 4.2, mh: .65 }); lobbySign.position.set(X(330), base + 3.0, Z(41.5)); group.add(lobbySign);
      // 邮箱（西墙）
      const mb = lg(group, 1, 84, 190, 1.1, Math.PI / 2); for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { box(mb, .38, .3, .2, lam(0x3d4954), -.66 + k * .44, .36 - r * .38, .06); box(mb, .26, .045, .03, lam(0x0e151c), -.66 + k * .44, .38 - r * .38, .17); box(mb, .1, .06, .03, lam(0x8a7a59), -.66 + k * .44, .27 - r * .38, .17); }
      // 长椅与旧沙发在门厅
      const b1 = lg(group, 1, 160, 270, 0, Math.PI / 2); mkSofa(b1, 2.7, 0x3d4b57, 0x52606a);
      const b2 = lg(group, 1, 820, 500, 0, 0); fillBench(b2); // 走廊尽头的旧长椅
      // 配电房（右房）
      const pan = lg(group, 1, 950, 70, 0, 0); for (let i = 0; i < 5; i++) { const px = -.9 + i * .44; box(pan, .35, 1.15, .26, lam(i % 2 ? 0x3a464e : 0x44515a), px, 1.55, 0); cyl(pan, .095, .095, .06, lam(0x131b20), px, 1.83, .16, 14).rotation.x = Math.PI / 2; box(pan, .21, .08, .03, bas(i % 3 ? 0x93a3a0 : 0xc6534a), px, 1.5, .15); box(pan, .18, .04, .03, lam(0x1a2227), px, 1.35, .15); }
      cyl(group, .035, .035, 3.05, lam(0x7b4a44), X(788), base + 1.52, Z(43), 8); const em = glowAt(group, 1, 1090, 80, 2.5, 0xd44e4e, 1.4, .4); dyn.emergencyGlow = em;
      const notice = canvasTex(512, 420, (c, w, h) => { c.fillStyle = '#b9ad91'; c.fillRect(0, 0, w, h); c.strokeStyle = '#5c4b36'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#3f3124'; c.textAlign = 'center'; c.font = '700 46px "KaiTi",serif'; c.fillText('一号公寓住户须知', w / 2, 68); c.font = '500 27px "KaiTi",serif'; ['夜里听到有人叫你，不要回头。', '声控灯熄灭时，靠墙站好。', '十点后不要敲门，也不要开门。', '本楼没有新住户。', '—— 楼长 留'].forEach((s, i) => c.fillText(s, w / 2, 128 + i * 54)); }); const nb = new T.Mesh(new T.PlaneGeometry(2.1, 1.72), new T.MeshLambertMaterial({ map: notice })); nb.position.set(X(920), base + 1.75, Z(40.55)); group.add(nb);
      // 走廊旧长椅
      const ws = lg(group, 1, 470, 480, 0, 0); fillBench(ws);
      // 其余层也补一个走廊长椅/盆栽？留白让走廊更克制
    }
  }
  function fillBench(g) { for (let i = 0; i < 3; i++) box(g, 2.0, .06, .15, lam(0x664934), 0, .46, -.1 + i * .15); for (let i = 0; i < 3; i++) box(g, 2.0, .15, .05, lam(0x59402e), 0, .62 + i * .16, -.25); for (const sx of [-.82, .82]) { box(g, .08, .46, .5, lam(0x1e262c), sx, .23, .02); box(g, .08, .85, .08, lam(0x1e262c), sx, .64, -.25); } }

  // ============================================================
  // 生成整套公寓
  // ============================================================
  Game3DBuilders.apartment = function () {
    const g = new T.Group(); g.name = 'apartment';
    // 公寓基础环境光：保证不开手电也能辨认房间轮廓；手电与各房间局部灯具负责焦点和气氛
    g.add(new T.HemisphereLight(0x93a0be, 0x2b2027, 0.36));
    g.add(new T.AmbientLight(0x707688, 0.24));
    const dyn = { doors: [], candles: [], hallGlows: [], lampGlows: [], eyes: [], gates: [], fish: null, people: {}, npcs: [], family: null };
    const floors = {};
    for (let f = 1; f <= 10; f++) { const fg = new T.Group(); fg.name = 'floor-' + f; g.add(fg); floors[f] = fg; buildShell(fg, f, dyn); decorateFloor(f, fg, dyn); }
    for (const spot of window.GameNight.spots) {
      if (spot.name !== '衣柜') continue;
      const cabinet = lg(floors[spot.f], spot.f, spot.x, spot.y - D.floorTop(spot.f), 0, Math.PI);
      mkCabinet(cabinet, 1.65, 2.1, .8, lam(0x312820), 2);
    }
    // 东外墙（贯穿十层）
    const outerEast = box(g, .5, 10 * FH + .1, M(600), lam(0x1d232c), X(1241), 5 * FH, Z(320));
    // 闸门（建在其所在楼层组里）
    D.APT_GATES.forEach(gate => { const f = D.floorAtY(gate.y + gate.h / 2); buildGateVisual(g, gate, f, floors[f], dyn); });
    // 交互/回响标记（跟随全局高度；楼梯物品也跟着坡道）
    const im = buildInteractMarkers('apartment', g, null); im.forEach(m => { m.visible = false; }); dyn.markers = im;
    const em = buildEchoMarkers('apartment', g); em.forEach(m => { m.visible = false; }); dyn.echoes = em;
    // NPC
    const defs = [
      { type: 'meng', x: 400, y: 4355, active: s => true },
      { type: 'chenchen', x: 222, y: 4508, active: s => !!s.flags.chenchen_saved },
      { type: 'ku', x: 958, y: 4332, active: s => !s.flags.chenchen_saved },
      { type: 'xuqin', x: 452, y: 3290, active: s => !!s.flags.no_look_done },
      { type: 'yingyue', x: 300, y: 1466, active: s => !!s.flags.doll_clue },
      { type: 'puppet', x: 880, y: 806, active: s => true }
    ];
    defs.forEach(d => { const npc = makePerson(d.type); const pos = K.apos(d.x, d.y, 0); npc.position.copy(pos); if (d.type === 'ku') npc.position.y += .05; g.add(npc); dyn.people[d.type] = { group: npc, def: d, floor: D.floorAtY(d.y), phase: hash(d.x, d.y) * 6.28 }; });
    // 无面鬼
    const watcher = makePerson('faceless'); watcher.visible = false; g.add(watcher); dyn.watcher = watcher;
    // 融合版：怪物/亡魂 BOSS 的动态模型池（按 runtime.enemies 同步；不改变原有无面鬼 watcher）
    dyn.fusionMeshes = new Map();
    // 26 种怪物各用辨识度不同的程序化造型；每个造型带可动的手臂 / 腿 / 躯干部件供攻击动画使用
    function makeFusionMonster(id) {
      let mg;
      const part = (g, arms, legs, body, head) => { g.userData.monsterId = id; g.userData.parts = { arms: arms || [], legs: legs || [], body: body || null, head: head || null }; (arms || []).forEach(a => { a.userData.baseX = a.rotation.x; a.userData.baseZ = a.rotation.z; }); (legs || []).forEach(l => { l.userData.baseX = l.rotation.x; l.userData.baseZ = l.rotation.z; }); return g; };
      const limb = (parent, rt, rb, len, mat, x, y, z) => { const m = cyl(parent, rt, rb, len, mat, x, y, z, 7); return m; };
      const eyeGlow = (parent, color, x, y, z, size) => { const e = sph(parent, .044, bas(color), x, y, z, 1.25, .8, .5); const gl = glowSprite(color, .8, .5); gl.position.set(x, y, z + .06); parent.add(gl); return e; };
      if (id === 'ku' || id === 'meng' || id === 'xuqin' || id === 'yingyue' || id === 'faceless') { mg = makePerson(id); return part(mg, mg.userData.arms || [], [], null, null); }
      if (id === 'xiaoba') {
        mg = makePerson('chenchen'); mg.scale.setScalar(.82);
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const orb = glowSprite(i % 2 ? 0xff8b74 : 0x9cd8e2, .7, .42); orb.position.set(Math.cos(a) * .9, 1.1 + Math.sin(a * 2) * .32, Math.sin(a) * .65); mg.add(orb); }
        return part(mg, [], [], null, null);
      }
      if (id === 'rag_puppet') { mg = makePerson('puppet'); mg.scale.setScalar(.9); return part(mg, mg.userData.arms || [], [], null, null); }
      mg = new T.Group();
      const dark = lam(0x151820), bone = lam(0xbcb4a2), blood = lam(0x6e2228), wet = lam(0x283b43);
      if (id === 'roamer') {
        const body = cyl(mg, .24, .3, .78, lam(0x2b3038), 0, 1.05, 0, 9); body.rotation.x = .16;
        sph(mg, .2, lam(0x31343b), 0, 1.62, .12, 1, 1.05, .92); sph(mg, .205, lam(0x0b0d11), 0, 1.68, .06, 1.04, .7, .95);
        eyeGlow(mg, 0xffb15e, -.07, 1.62, .28, .05); eyeGlow(mg, 0xffb15e, .07, 1.62, .28, .05);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .32, 1.38, .03); a.rotation.z = s * -.22; limb(a, .05, .04, .86, lam(0x2a2d33), 0, -.43, 0); sph(a, .065, lam(0xbfb7a6), 0, -.9, .04, 1.15, 1.1, .8); for (let k = -1; k <= 1; k++) limb(a, .013, .008, .2, bone, k * .035, -1.02, .05); mg.add(a); return a; });
        const legs = [-1, 1].map(s => { const l = new T.Group(); l.position.set(s * .12, .8, 0); limb(l, .065, .055, .8, lam(0x1f262e), 0, -.4, 0); box(l, .16, .09, .28, lam(0x0e1217), 0, -.82, .05); mg.add(l); return l; });
        for (let k = 0; k < 3; k++) { const p = new T.Mesh(new T.CircleGeometry(.11 - k * .015, 10), bas(0x243e49, { transparent: true, opacity: .45 })); p.rotation.x = -Math.PI / 2; p.position.set(.15 + k * .18, .02, .2 + k * .12); mg.add(p); }
        return part(mg, arms, legs, body, null);
      }
      if (id === 'wet_footprints') {
        for (let k = 0; k < 7; k++) { const p = new T.Mesh(new T.CircleGeometry(.14, 9), bas(0x1f3d49, { transparent: true, opacity: .6 - k * .045 })); p.rotation.x = -Math.PI / 2; p.position.set((k % 2 ? .16 : -.16), .02, -.7 + k * .28); mg.add(p); }
        const body = sph(mg, .26, new T.MeshBasicMaterial({ color: 0x203d4c, transparent: true, opacity: .32 }), 0, 1.0, 0, .8, 1.8, .7); const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .25, 1.25, 0); limb(a, .035, .02, .72, new T.MeshBasicMaterial({ color: 0x355d6c, transparent: true, opacity: .42 }), 0, -.36, 0); mg.add(a); return a; });
        const gl = glowSprite(0x4ca9bf, 1.6, .25); gl.position.set(0, .6, 0); mg.add(gl); return part(mg, arms, [], body, null);
      }
      if (id === 'whisperer') {
        const body = box(mg, .62, 1.75, .16, lam(0x090b10), 0, 1.05, -.08, 0, 0, .06); sph(mg, .17, lam(0x05060a), 0, 1.2, .1, 1.05, 1.35, .65);
        for (let k = -2; k <= 2; k++) { const th = box(mg, .15 + Math.abs(k) * .04, .05, .04, bas(0x9bbbc0), k * .052, 1.12 + (k % 2) * .02, .19, 0, 0, k * .12); }
        const eyes = [-1, 1].map(s => eyeGlow(mg, 0x9ed5d8, s * .12, 1.52, .16, .04));
        return part(mg, [], [], body, null);
      }
      if (id === 'corridor_shade') {
        const body = box(mg, 1.0, 1.85, .12, new T.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: .92 }), 0, 1.0, -.02, 0, 0, .1); box(mg, .55, 1.1, .1, lam(0x0a0d13), .08, 1.35, .04, 0, 0, -.15); eyeGlow(mg, 0xe2c97a, .08, 1.65, .1, .035);
        return part(mg, [], [], body, null);
      }
      if (id === 'chandelier') {
        cyl(mg, .025, .03, 1.1, lam(0x292c2f), 0, 3.0, 0, 6); const body = cyl(mg, .34, .22, .42, lam(0x28272b), 0, 2.35, 0, 10); box(mg, .8, .08, .8, lam(0x39373a), 0, 2.1, 0);
        eyeGlow(mg, 0xff6b5e, -.12, 2.38, .2, .04); eyeGlow(mg, 0xff6b5e, .12, 2.38, .2, .04);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .32, 2.15, 0); limb(a, .045, .028, 1.05, lam(0x26242a), 0, -.52, 0); for (let k = -1; k <= 1; k++) limb(a, .012, .007, .24, bone, k * .03, -1.12, .03); mg.add(a); return a; });
        return part(mg, arms, [], body, null);
      }
      if (id === 'crawler') {
        const body = sph(mg, .42, wet, 0, .36, 0, 1.3, .65, 1.75); sph(mg, .2, lam(0x182a33), 0, .4, .68, 1.0, .75, 1.0); eyeGlow(mg, 0x72d2df, -.08, .46, .84, .04); eyeGlow(mg, 0x72d2df, .08, .46, .84, .04);
        const legs = [-1, 1].flatMap(s => [-.3, .26].map(z => { const l = new T.Group(); l.position.set(s * .38, .3, z); limb(l, .05, .025, .62, wet, s * .22, -.13, 0); l.rotation.z = s * .85; mg.add(l); return l; }));
        return part(mg, [], legs, body, null);
      }
      if (id === 'split_corpse') {
        box(mg, .36, .86, .28, lam(0x6e493c), -.23, 1.05, 0, 0, 0, .06); box(mg, .36, .86, .28, lam(0x6e493c), .24, 1.05, 0, 0, 0, -.08); box(mg, .08, .8, .08, bas(0x1a0808), 0, 1.05, .12);
        const hd = sph(mg, .18, lam(0x725042), 0, 1.64, .04, 1, 1.1, .92); box(mg, .25, .06, .05, lam(0x1c0b0b), 0, 1.6, .2, 0, 0, .12); eyeGlow(mg, 0xffa15e, -.07, 1.69, .2, .04); eyeGlow(mg, 0xffa15e, .07, 1.69, .2, .04);
        const arms = [-1, 1].flatMap(s => [0, 1].map(k => { const a = new T.Group(); a.position.set(s * .3, 1.38 - k * .2, k ? -.08 : .05); limb(a, .05, .035, .74, lam(s * (k ? 1 : -1) > 0 ? 0x7c5646 : 0x684437), 0, -.36, 0); limb(a, .04, .02, .3, lam(0x815d4e), 0, -.82, .04); mg.add(a); return a; }));
        const legs = [-1, 1].map(s => limb(mg, .065, .055, .8, lam(0x2d2422), s * .17, .4, 0)); return part(mg, arms, legs, null, hd);
      }
      if (id === 'eavesdropper') {
        const ear = new T.Group(); ear.position.set(0, 1.72, 0); ear.rotation.z = .18;
        const tor = new T.Mesh(new T.TorusGeometry(.42, .13, 8, 22, Math.PI * 1.65), lam(0x80595b)); tor.rotation.z = .5; ear.add(tor); sph(ear, .28, lam(0x9a696b), 0, 0, 0, .7, 1.1, .45); sph(ear, .16, lam(0x30191c), 0, 0, .16, .8, 1.15, .5); mg.add(ear);
        for (let k = -1; k <= 1; k++) { const a = new T.Group(); a.position.set(k * .48, 1.12, -.1); limb(a, .025, .012, 1.0, lam(0x775155), 0, -.5, 0); sph(a, .05, lam(0x9f7678), 0, -1.02, .02, 1.2, .8, .9); mg.add(a); }
        const gl = glowSprite(0xd06c78, 1.9, .28); gl.position.set(0, 1.72, .25); mg.add(gl); return part(mg, [], [], ear, null);
      }
      if (id === 'frost_wraith' || id === 'frost') {
        const ice = lam(0xa8d9e4), iceD = lam(0x5f9fb3), body = cyl(mg, .2, .36, 1.1, new T.MeshLambertMaterial({ color: 0x8fcbd9, transparent: true, opacity: .82 }), 0, 1.15, 0, 7);
        for (let k = 0; k < 7; k++) { const a = k * 1.1; const c = cyl(mg, .015, .09, .5 + (k % 3) * .16, k % 2 ? ice : iceD, Math.cos(a) * .3, 1.2 + (k % 3) * .22, Math.sin(a) * .26, 5); c.rotation.z = (k % 2 ? 1 : -1) * .35; }
        sph(mg, .17, ice, 0, 1.85, .05, 1, 1.1, .95); eyeGlow(mg, 0xc6f5ff, -.06, 1.88, .18, .04); eyeGlow(mg, 0xc6f5ff, .06, 1.88, .18, .04);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .32, 1.5, 0); limb(a, .06, .02, .9, iceD, 0, -.45, 0); mg.add(a); return a; });
        const gl = glowSprite(0x8cdcf0, 2.3, .3); gl.position.set(0, 1.25, 0); mg.add(gl); return part(mg, arms, [], body, null);
      }
      if (id === 'spider') {
        const body = sph(mg, .4, lam(0x1a1c21), 0, 1.25, -.15, 1.15, .9, 1.4); sph(mg, .27, lam(0x302b2e), 0, 1.28, .38, .9, .85, .9); for (let k = 0; k < 3; k++) eyeGlow(mg, 0xffbf61, -.1 + k * .1, 1.38, .62, .04);
        const legs = []; for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const l = new T.Group(); l.position.set(s * .3, 1.18, -.35 + k * .32); limb(l, .05, .02, 1.05, lam(0x1f2126), s * .45, -.4, 0); l.rotation.z = s * (1.05 - k * .22); mg.add(l); legs.push(l); }
        const sac = sph(mg, .25, bas(0xd9e0da, { transparent: true, opacity: .5 }), 0, 1.6, -.62, 1, 1.15, 1); const gl = glowSprite(0xd57f8f, 1.6, .25); gl.position.set(0, 1.2, -.3); mg.add(gl); return part(mg, [], legs, body, null);
      }
      if (id === 'mirror_shadow') {
        const body = cyl(mg, .16, .26, .95, new T.MeshLambertMaterial({ color: 0xaac0ce, transparent: true, opacity: .5 }), 0, 1.1, 0, 8);
        sph(mg, .16, new T.MeshLambertMaterial({ color: 0xcad9e2, transparent: true, opacity: .58 }), 0, 1.72, 0, 1, 1.08, .9);
        const shard = new T.Mesh(new T.BoxGeometry(.06, .92, .46), new T.MeshPhongMaterial({ color: 0x95b8ca, transparent: true, opacity: .72, specular: 0xffffff, shininess: 140 })); shard.position.set(.38, 1.2, .1); shard.rotation.z = .28; mg.add(shard);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .27, 1.38, 0); limb(a, .045, .035, .78, new T.MeshLambertMaterial({ color: 0xb8cbd7, transparent: true, opacity: .52 }), 0, -.38, 0); mg.add(a); return a; });
        const gl = glowSprite(0xa8d9ee, 1.8, .23); gl.position.set(0, 1.2, .1); mg.add(gl); return part(mg, arms, [], body, null);
      }
      if (id === 'coffin_nailer') {
        const body = cyl(mg, .28, .34, 1.3, lam(0x3e3934), 0, 1.2, 0, 8); sph(mg, .17, lam(0x6e6759), 0, 1.95, .02, 1, 1.1, .95); eyeGlow(mg, 0xe2a760, -.06, 1.97, .16, .035); eyeGlow(mg, 0xe2a760, .06, 1.97, .16, .035);
        const plank = new T.Group(); plank.position.set(0, 1.18, .42); plank.rotation.x = -.12; box(plank, .72, 2.0, .13, lam(0x4a3425), 0, 0, 0); for (let k = -2; k <= 2; k++) { cyl(plank, .018, .025, .3, lam(0x919b9b), k * .12, .7 - Math.abs(k) * .32, .09, 6).rotation.x = Math.PI / 2; } mg.add(plank);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .32, 1.55, .05); limb(a, .07, .055, .95, lam(0x403a34), 0, -.45, .1); a.rotation.x = -.35; mg.add(a); return a; });
        const legs = [-1, 1].map(s => limb(mg, .075, .065, .85, lam(0x25231f), s * .15, .42, 0)); return part(mg, arms, legs, body, null);
      }
      if (id === 'blood_walker') {
        const body = sph(mg, .34, new T.MeshPhongMaterial({ color: 0x6d151a, transparent: true, opacity: .88, shininess: 100 }), 0, 1.1, 0, 1, 1.85, .82); sph(mg, .21, lam(0x8a2025), 0, 1.82, .08, .95, 1.05, .9);
        eyeGlow(mg, 0xff7665, -.07, 1.84, .24, .035); eyeGlow(mg, 0xff7665, .07, 1.84, .24, .035);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .3, 1.45, 0); limb(a, .075, .03, 1.0, new T.MeshPhongMaterial({ color: 0x691719, transparent: true, opacity: .82 }), 0, -.52, .05); for (let k = 0; k < 3; k++) sph(a, .045, bas(0xb82c2f), .02 * k, -.95 - k * .09, .12, .7, 1.8, .7); mg.add(a); return a; });
        for (let k = 0; k < 8; k++) { const p = new T.Mesh(new T.CircleGeometry(.1 + (k % 2) * .05, 9), bas(0x581417, { transparent: true, opacity: .55 })); p.rotation.x = -Math.PI / 2; p.position.set(Math.sin(k * 2.1) * .45, .02, Math.cos(k * 1.7) * .45); mg.add(p); }
        const gl = glowSprite(0xb3262c, 1.8, .24); gl.position.set(0, 1.1, 0); mg.add(gl); return part(mg, arms, [], body, null);
      }
      if (id === 'grinder') {
        const body = box(mg, .8, .95, .5, lam(0x4b433d), 0, 1.25, 0); sph(mg, .28, lam(0x5b5048), 0, 1.92, .05, 1.15, .95, .95); eyeGlow(mg, 0xff8c58, -.08, 1.94, .3, .04); eyeGlow(mg, 0xff8c58, .08, 1.94, .3, .04);
        const arms = [[-.38, 0x8a6e56, 'cleaver'], [.38, 0x4e5a5f, 'saw']].map(([s, col, kind]) => { const a = new T.Group(); a.position.set(s, 1.55, 0); limb(a, .115, .09, .95, lam(col), 0, -.45, 0); const tool = kind === 'cleaver' ? box(a, .62, .85, .06, lam(0x9da7a6), s * .28, -.92, .1, 0, 0, s * -.24) : box(a, .36, 1.02, .07, lam(0x7e8a8a), 0, -.94, .08); if (kind === 'saw') for (let k = 0; k < 6; k++) box(a, .11, .1, .08, lam(0x9ba5a4), -.15 + k * .06, -1.3 - k * .1, .1, 0, 0, .4); mg.add(a); return a; });
        const legs = [-1, 1].map(s => limb(mg, .105, .085, .85, lam(0x2e2b28), s * .2, .43, 0)); return part(mg, arms, legs, body, null);
      }
      if (id === 'chonglou') {
        const body = sph(mg, .5, lam(0x4c4236), 0, 1.15, 0, .9, 1.25, .8); for (let k = 0; k < 7; k++) { const a = k * 2.1; sph(mg, .11 + (k % 3) * .035, bas(k % 2 ? 0x9ac85a : 0x5e9c48, { transparent: true, opacity: .85 }), Math.cos(a) * .32, .95 + (k % 4) * .2, Math.sin(a) * .26 + .12, 1, 1.4, .8); }
        sph(mg, .2, lam(0x594b3d), 0, 1.88, .08, 1, .9, .9); eyeGlow(mg, 0xc8e55b, -.07, 1.9, .25, .035); eyeGlow(mg, 0xc8e55b, .07, 1.9, .25, .035);
        const arms = [-1, 1].flatMap(s => [0, 1, 2].map(k => { const a = new T.Group(); a.position.set(s * .46, 1.42 - k * .22, 0); a.rotation.z = s * (-.5 + k * .5); limb(a, .035, .014, .95, lam(0x4e453a), 0, -.44, 0); mg.add(a); return a; }));
        const legs = [-1, 1].map(s => limb(mg, .075, .055, .72, lam(0x3d3730), s * .2, .36, 0)); return part(mg, arms, legs, body, null);
      }
      if (id === 'needle') {
        const body = cyl(mg, .16, .23, 1.08, lam(0x777b7c), 0, 1.18, 0, 8); sph(mg, .17, lam(0xa7a59b), 0, 1.82, .03, 1, 1.1, .92);
        box(mg, .2, .09, .04, lam(0xc8d2d0), 0, 1.82, .17); eyeGlow(mg, 0x9fdbe0, -.06, 1.88, .15, .035); eyeGlow(mg, 0x9fdbe0, .06, 1.88, .15, .035);
        const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .25, 1.48, .05); limb(a, .045, .034, .75, lam(0x6e7374), 0, -.37, 0); if (s > 0) { const sy = new T.Group(); sy.position.set(0, -.78, .1); sy.rotation.x = -1.25; cyl(sy, .11, .085, .62, new T.MeshPhongMaterial({ color: 0xb8d2d2, transparent: true, opacity: .72 }), 0, .5, 0, 10); cyl(sy, .018, .018, .6, bas(0xdbe8e8), 0, 1.12, 0, 6); a.add(sy); } mg.add(a); return a; });
        const legs = [-1, 1].map(s => limb(mg, .06, .05, .8, lam(0x3c4448), s * .11, .4, 0)); return part(mg, arms, legs, body, null);
      }
      if (id === 'cocoon_hatcher') {
        const body = cyl(mg, .3, .36, 1.05, lam(0x393e3a), 0, 1.05, 0, 8); const sac = sph(mg, .42, lam(0x6f6a55), 0, 1.3, -.34, 1.0, 1.25, .9); for (let k = 0; k < 4; k++) { const band = new T.Mesh(new T.TorusGeometry(.34 - k * .045, .025, 6, 14), lam(0x34322c)); band.rotation.x = Math.PI / 2; band.position.set(0, .95 + k * .22, -.34); mg.add(band); }
        sph(mg, .18, lam(0x464b43), 0, 1.74, .1, 1, .9, .9); eyeGlow(mg, 0xd8df7e, -.07, 1.76, .25, .035); eyeGlow(mg, 0xd8df7e, .07, 1.76, .25, .035);
        const arms = [-1, 1].flatMap(s => [0, 1].map(k => { const a = new T.Group(); a.position.set(s * .32, 1.38 - k * .3, .05); limb(a, .055, .015, .92, lam(0x494c43), s * .3, -.36, .08); a.rotation.z = s * (1.15 - k * .4); mg.add(a); return a; }));
        return part(mg, arms, [], body, null);
      }
      if (id === 'tv_wraith') {
        const body = box(mg, .46, 1.15, .22, new T.MeshBasicMaterial({ color: 0x91c6cf, transparent: true, opacity: .55 }), 0, 1.12, 0); box(mg, .34, .34, .2, lam(0x0c1419), 0, 1.82, .02); box(mg, .26, .06, .03, bas(0xe8f4f1), -.02, 1.83, .14); box(mg, .16, .04, .03, bas(0xe8f4f1), .08, 1.74, .14);
        for (let k = 0; k < 6; k++) box(mg, .38 + (k % 3) * .15, .03, .03, bas(0xbfe3e8, { transparent: true, opacity: .5 }), (k % 2 ? -.08 : .08), .7 + k * .22, .15);
        const gl = glowSprite(0x84d4e3, 2.1, .32); gl.position.set(0, 1.25, .1); mg.add(gl); return part(mg, [], [], body, null);
      }
      // 兜底：暗影游魂
      const body = cyl(mg, .22, .3, 1.0, lam(0x242b32), 0, 1.1, 0, 8); sph(mg, .18, lam(0x2f3840), 0, 1.7, .05); eyeGlow(mg, 0xd8a36a, -.06, 1.72, .2, .04); eyeGlow(mg, 0xd8a36a, .06, 1.72, .2, .04);
      const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * .28, 1.4, 0); limb(a, .045, .03, .8, lam(0x242b32), 0, -.4, 0); mg.add(a); return a; });
      return part(mg, arms, [], body, null);
    }
    // 44 台里爬出来的怨灵（实时危险事件：看电视仪式与诡异暴动时出现，体型随暴动急剧变大）
    const tvGhostMesh = makePerson('faceless'); tvGhostMesh.visible = false;
    const tvGhostRed = glowSprite(0xff2b2b, 2.6, 0); tvGhostRed.position.set(0, 1.25, 0.18); tvGhostMesh.add(tvGhostRed); tvGhostMesh.userData.redAura = tvGhostRed;
    g.add(tvGhostMesh); dyn.tvGhostMesh = tvGhostMesh;
    // 补足远端灯的照明；近端沿用 zoneGlow，整栋楼只额外使用一个灯位。
    const farLamp = new T.PointLight(0xffd6a0, 0, 6, 2);
    g.add(farLamp);
    // 楼层开关：只把当前层 ±1 留在场景树里（其余整层摧出，three 每帧不再递归/裁剪那 7 层的上千个对象）
    function setFloorVisible(cur, state) {
      for (let k = 1; k <= 10; k++) {
        const fl = floors[k], show = Math.abs(k - cur) <= 1;
        if (show) { if (fl.parent !== g) g.add(fl); fl.visible = true; }
        else { fl.visible = false; if (fl.parent === g) g.remove(fl); }
      }
      outerEast.visible = true;
    }
    // 场景暖光/关键局部光
    function zoneGlow(f, state, f2) {
      const p = state.player; const z = K.aptZone(p.x, p.y), base = baseOf(f);
      if (p.x >= 1118) return { x: X(1176), y: z.ly < 420 ? base + (1 - z.ly / 420) * FH + 2.2 : base + 2.2, z: Z(Math.min(590, Math.max(30, z.ly))), color: 0x9db6c8, intensity: .42, dist: 7.5 };
      if (z.ly >= 408) { // 走廊：靠最近走廊灯
        const cx = p.x < 640 ? 360 : 900; return { x: X(cx), y: base + 2.55, z: Z(470), color: state.flags.skill_mirror_bless ? 0xb6c7e3 : 0xf0d29a, intensity: .56, dist: 6.4 };
      }
      const left = p.x < 640; const key = f + (left ? 'L' : 'R');
      switch (key) {
        case '10L': return { x: X(560), y: base + 1.5, z: Z(98), color: 0xffce8b, intensity: .78, dist: 9 };
        case '10R': return { x: X(900), y: base + 2.2, z: Z(160), color: 0x8ea6c0, intensity: .22, dist: 6 };
        case '9L': return { x: X(338), y: base + .6, z: Z(292), color: state.flags.warden_done ? 0xffd091 : 0xff8355, intensity: state.flags.warden_done ? .7 : .85, dist: 8.5 };
        case '9R': return { x: X(880), y: base + 1.5, z: Z(206), color: 0x9a70c4, intensity: .52, dist: 8 };
        case '8L': return { x: X(300), y: base + 2.25, z: Z(240), color: state.flags.yingyue_done ? 0xffcdb2 : 0xf0a0bd, intensity: state.flags.yingyue_done ? .72 : .56, dist: 8.5 };
        case '8R': return { x: X(900), y: base + 2.1, z: Z(220), color: 0x8c9db4, intensity: .24, dist: 7 };
        case '7L': return { x: X(360), y: base + 2.35, z: Z(268), color: 0xa6c8e0, intensity: .5, dist: 8.2 };
        case '7R': return { x: X(900), y: base + 2.2, z: Z(230), color: 0x8f8b84, intensity: .2, dist: 6 };
        case '6L': return { x: X(360), y: base + 2.3, z: Z(210), color: 0xd0a57f, intensity: .36, dist: 7.6 };
        case '6R': return { x: X(900), y: base + 2.3, z: Z(250), color: 0x8db6b4, intensity: .48, dist: 7.6 };
        case '5L': return { x: X(330), y: base + 1.65, z: Z(245), color: 0xff7168, intensity: .78, dist: 8.2 };
        case '5R': return { x: X(892), y: base + 1.55, z: Z(185), color: 0xe4403d, intensity: .42, dist: 6.5 };
        case '4L': return { x: X(195), y: base + 1.25, z: Z(84), color: state.flags.family_restored ? 0xffd29a : (state.flags.tv_done ? 0x7fc7df : 0x6eb9d8), intensity: state.flags.family_restored ? .72 : .55, dist: 8.5 };
        case '4R': return { x: X(900), y: base + 2.2, z: Z(230), color: 0x94a2b2, intensity: .2, dist: 6 };
        case '3L': return { x: X(310), y: base + 1.7, z: Z(260), color: 0xffb673, intensity: .8, dist: 8.7 };
        case '3R': return { x: X(965), y: base + 1.55, z: Z(142), color: state.flags.chenchen_saved ? 0x8f4646 : 0xcc4b4e, intensity: state.flags.chenchen_saved ? .42 : .62, dist: 7.6 };
        case '2L': return { x: X(330), y: base + 2.6, z: Z(195), color: 0xffcf92, intensity: .42, dist: 7.2 };
        case '2R': return { x: X(900), y: base + 2.2, z: Z(220), color: 0x8d9aaa, intensity: .2, dist: 6 };
        case '1L': return { x: X(330), y: base + 2.5, z: Z(90), color: 0xa8bed0, intensity: .38, dist: 8 };
        case '1R': return { x: X(950), y: base + 2.2, z: Z(120), color: 0x8da7b1, intensity: .34, dist: 7 };
        default: return { x: X(640), y: base + 1.8, z: Z(220), color: 0xffd0a0, intensity: .5, dist: 7 };
      }
    }
    function update(state, time, runtime, engine) {
      for (const door of dyn.doors) door.mesh.rotation.y = state.night?.doors[door.key] ? 0 : door.angle;
      const f = engine.currentFloor || D.floorAtY(state.player.y); const fl = state.flags; const base = baseOf(f);
      const player = state.player;
      const hall = player.x < 1118 && K.aptZone(player.x, player.y).ly >= 408;
      const farIndex = player.x < 640 ? 1 : 0;
      farLamp.position.set(X(farIndex ? 900 : 360), base + 2.57, Z(470));
      farLamp.intensity = hall ? 1.05 : 0;
      // TV 屏幕
      const tvRitual = runtime.tvRitual && runtime.tvRitual.active;
      if (dyn.tray) {
        dyn.tray.position.z += ((runtime.drawerOut ? .35 : 0) - dyn.tray.position.z) * .18;
        dyn.print.visible = !state.neighbors.photo;
        dyn.readLamp.visible = state.neighbors.lamp;
      }
      if (dyn.tvMat) {
        if (tvRitual) {
          if (runtime.tvRitual.rioting) dyn.tvMat.color.setRGB(.86 + .12 * Math.sin(time * 22), .10 + .06 * Math.sin(time * 9), .08);
          else dyn.tvMat.color.setRGB(.16 + .18 * (.55 + .45 * Math.sin(time * 13)), .30 + .14 * (.55 + .45 * Math.sin(time * 8)), .46 + .14 * Math.sin(time * 7));
        } else {
          const fl1 = .62 + .2 * Math.sin(time * 6.3) + .08 * Math.sin(time * 17.1);
          if (fl.tv_done) dyn.tvMat.color.setRGB(.58 + .1 * Math.sin(time * 2.1), .42 + .08 * Math.sin(time * 2.6), .27 + .04 * Math.sin(time * 3.2)); else dyn.tvMat.color.setRGB(.08 * fl1, .22 * fl1, .3 * fl1);
        }
      }
      if (dyn.tvGlow) dyn.tvGlow.material.opacity = tvRitual ? (runtime.tvRitual.rioting ? .62 + .12 * Math.sin(time * 20) : .40 + .12 * Math.sin(time * 8)) : (fl.tv_done ? .26 : .3 + .08 * Math.sin(time * 5.1));
      // 从电视里爬出的怨灵：看电视时缓慢蠕动成形，暴动时变大、变快、满脸杀气地追向玩家
      if (dyn.tvGhostMesh) {
        const tg = runtime.tvGhost;
        if (tg && tg.visible && state.map === 'apartment') {
          const p3 = K.apos(tg.x, tg.y, 0), sc = tg.scale || .5, rage = tg.rage || 0;
          dyn.tvGhostMesh.visible = Math.abs(D.floorAtY(tg.y) - f) <= 1;
          dyn.tvGhostMesh.position.set(p3.x, p3.y + .02 + Math.sin(time * 20) * .025 * (.4 + rage), p3.z);
          dyn.tvGhostMesh.scale.set(sc, sc * (1 + rage * .16 + Math.sin(time * 26) * .035 * rage), sc);
          dyn.tvGhostMesh.rotation.y = Math.atan2(state.player.x - tg.x, state.player.y - tg.y);
          dyn.tvGhostMesh.rotation.z = Math.sin(time * 17) * (.04 + rage * .10);
          dyn.tvGhostMesh.rotation.x = rage * .14 * Math.sin(time * 11);
          const ra = dyn.tvGhostMesh.userData.redAura; if (ra) ra.material.opacity = .07 + rage * .42 + Math.sin(time * 9) * .05;
        } else dyn.tvGhostMesh.visible = false;
      }
      // 烛火
      dyn.candles.forEach(c => { const k = .82 + .18 * Math.sin(time * 9 + c.ph) + .08 * Math.sin(time * 17 + c.ph * 2); c.flame.scale.set(.72 * k, 1.5 * k, .72 * k); c.glow.material.opacity = c.base * k; c.flame.position.y += 0; });
      // 声控灯闪烁
      dyn.hallGlows.forEach((sp, i) => { const p = .82 + .14 * Math.sin(time * 1.6 + i * 2.3 + f) + (Math.sin(time * 9 + i * 3.7) > .965 ? -.55 : 0); sp.material.opacity = Math.max(.04, .27 * p); });
      // 眼睛
      const eyeOpen = fl.ying_clues && !fl.yingyue_done; const allEyesOff = !!fl.yingyue_done;
      dyn.eyes.forEach((e, i) => { if (allEyesOff) { e.group.visible = false; return; } if (!fl.yingyue_done && !fl.ying_clues && i % 4 !== 0) { e.group.visible = false; return; } e.group.visible = true; const blink = Math.sin(time * 1.8 + e.phase) > .87 ? .08 : 1; e.group.scale.y = (eyeOpen ? 1 : .72) * blink; e.group.position.y = e.baseY + Math.sin(time * .7 + i) * .015; if (engine && engine.camera) e.group.lookAt(engine.camera.position); });
      // 鱼缸与金鱼
      if (dyn.fish) { const show = !!fl.yingyue_done; dyn.fish.fish1.visible = dyn.fish.fish2.visible = show; if (dyn.tankGlow) { dyn.tankGlow.material.opacity = show ? .42 + .08 * Math.sin(time * 2.4) : .08; dyn.tankGlow.visible = true; } if (show) { dyn.fish.fish1.position.x = -.26 + Math.sin(time * .8) * .16; dyn.fish.fish1.position.y = .34 + Math.sin(time * 1.8) * .05; dyn.fish.fish1.position.z = Math.sin(time * .5) * .12; dyn.fish.fish1.rotation.y = Math.cos(time * .8) * .9; dyn.fish.fish2.position.x = .26 + Math.sin(time * .65 + 2.4) * .17; dyn.fish.fish2.position.y = .4 + Math.sin(time * 1.4 + 1) * .05; dyn.fish.fish2.position.z = Math.cos(time * .55 + 1) * .13; dyn.fish.fish2.rotation.y = -Math.cos(time * .65 + 2.4) * .9; } }
      if (dyn.fish && fl.yingyue_done) { /* 金鱼缸里的橙光由 tankGlow 表现 */ }
      // 应月状态
      const yp = dyn.people.yingyue; if (yp) { const npc = yp.group; const calm = !!fl.yingyue_done; npc.traverse(o => { /* find by userData only at root */ }); const u = npc.userData; if (u.darkEyes) u.darkEyes.visible = !calm; if (u.calmEyes) u.calmEyes.visible = calm; if (u.calmMouth) u.calmMouth.visible = calm; if (u.bowl) u.bowl.visible = calm; if (u.bunny) u.bunny.visible = !calm; if (u.aura) u.aura.material.opacity = calm ? .3 : .06; if (calm && u.fish) { u.fish[0].position.x = -.04 + Math.sin(time * 1.8) * .045; u.fish[1].position.x = .035 + Math.sin(time * 1.3 + 2) * .04; } npc.position.y = K.apos(300, 1466, 0).y + Math.sin(time * 1.6) * .012; }
      // 镜子里的影子 / 封印红缝 / 血丝 / 家人 / 怪物 / 闸门
      if (dyn.mirrorFig) { dyn.mirrorFig.visible = !!fl.mirror_done; dyn.mirrorFig.position.y = 1.34 + Math.sin(time * 1.1) * .012; }
      if (dyn.mirrorMat) dyn.mirrorMat.emissive.setRGB(.001 + .0006 * Math.sin(time * 1.7), .003 + .0012 * Math.sin(time * 1.4), .007 + .002 * Math.sin(time * 1.2));
      if (dyn.deepSeam) dyn.deepSeam.material.opacity = fl.family_restored ? .0 : (fl.tv_done ? .25 + .12 * Math.sin(time * 2.2) : 0);
      if (dyn.frostGlow) dyn.frostGlow.visible = !!fl.meng_truth;
      if (dyn.fuseGlow) { dyn.fuseGlow.visible = !fl.fuse_done; dyn.fuseGlow.material.opacity = .25 + .1 * Math.sin(time * 4); }
      if (dyn.kuShadow) dyn.kuShadow.visible = !fl.chenchen_saved;
      if (dyn.chonglou) dyn.chonglou.visible = !fl.six_1064_cleared; if (dyn.needleMan) dyn.needleMan.visible = !fl.six_1062_cleared;
      if (dyn.darkMass) dyn.darkMass.position.x = X(890) + Math.sin(time * .6) * .04; if (dyn.darkEyeBalls) { const sat = fl.no_look_done ? .55 : 1; dyn.darkEyeBalls.forEach((b, i) => { b.scale.y = (i < 2 ? .72 : 1.2) * sat * (1 + .08 * Math.sin(time * 2.6 + i)); }); }
      if (dyn.darkEyesGlow) dyn.darkEyesGlow.material.opacity = (fl.no_look_done ? .25 : .42) + .08 * Math.sin(time * 3.4);
      if (dyn.bloodWeb) dyn.bloodWeb.visible = !fl.warden_done;
      if (dyn.fireGlow) dyn.fireGlow.material.opacity = .38 + .12 * Math.sin(time * 5.4) + .05 * Math.sin(time * 10.1);
      if (dyn.family) { dyn.family.visible = !!fl.family_restored; if (dyn.family.visible) { dyn.family.position.y = baseOf(4) + Math.sin(time * .9) * .025; dyn.family.children.forEach((c, i) => { if (c.isSprite) return; c.position.y = Math.sin(time * 1.1 + i) * .02; }); } }
      if (dyn.lampGlows) dyn.lampGlows.forEach(sp => { sp.material.opacity = .46 + .04 * Math.sin(time * 2.4); });
      if (dyn.puppetGlow) dyn.puppetGlow.material.opacity = .17 + .06 * Math.sin(time * 1.8);
      if (dyn.redGlow) dyn.redGlow.material.opacity = .25 + .05 * Math.sin(time * 2.2);
      if (dyn.pinkGlow) dyn.pinkGlow.material.opacity = (fl.yingyue_done ? .24 : .3) + .04 * Math.sin(time * 1.6);
      if (dyn.mirrorGlow) dyn.mirrorGlow.material.opacity = .10 + .035 * Math.sin(time * 1.5);
      if (dyn.bathGlow) dyn.bathGlow.material.opacity = .22 + .07 * Math.sin(time * 1.9);
      if (dyn.helmetGlow) dyn.helmetGlow.material.opacity = .2 + .08 * Math.sin(time * 2.8);
      if (dyn.boxGlow) { dyn.boxGlow.material.opacity = .18 + .06 * Math.sin(time * 2.1); dyn.boxGlow.visible = true; }
      if (dyn.warmGlow) dyn.warmGlow.material.opacity = .24 + .05 * Math.sin(time * 2.5);
      if (dyn.emergencyGlow) dyn.emergencyGlow.material.opacity = .34 + .1 * Math.sin(time * 2.8);
      if (dyn.kuRedGlow) dyn.kuRedGlow.material.opacity = (fl.chenchen_saved ? .12 : .24) + .06 * Math.sin(time * 2.7);
      if (dyn.kuRed2) dyn.kuRed2.material.opacity = .16 + .05 * Math.sin(time * 3.2);
      if (dyn.darkEyesGlow) dyn.darkEyesGlow.material.opacity = (fl.no_look_done ? .2 : .38) + .08 * Math.sin(time * 3.4);
      // 闸门
      dyn.gates.forEach(gv => { gv.group.visible = !gateIsOpen(gv.def, state); if (gv.group.visible) gv.group.children.forEach(ch => { if (ch.material && ch.material.transparent && ch.material.opacity > .3) ch.material.opacity = Math.max(.25, Math.min(.9, ch.material.opacity + Math.sin(time * 1.4 + gv.def.y) * .003)); }); });
      // NPC：活动显隐 + 楼层剔除 + 呼吸
      Object.keys(dyn.people).forEach(k => { const p = dyn.people[k]; const active = p.def.active(state); const near = Math.abs(p.floor - f) <= 1; p.group.visible = active && near; if (p.group.visible) { const bpos = K.apos(p.def.x, p.def.y, 0); p.group.position.x = bpos.x; p.group.position.z = bpos.z; p.group.position.y = bpos.y + (k === 'ku' ? .05 : 0) + (k !== 'yingyue' ? Math.sin(time * 1.6 + p.phase) * .012 : 0); } });
      if (dyn.people.ku) { const k = dyn.people.ku; k.group.rotation.y = Math.sin(time * .45) * .12; }
      if (dyn.watcher) { const w = (runtime.watchers || [])[0]; if (w && state.map === 'apartment') { const wp = K.apos(w.x, w.y, 0); dyn.watcher.visible = Math.abs(D.floorAtY(w.y) - f) <= 1; dyn.watcher.position.set(wp.x, wp.y + Math.sin(time * 2.1) * .025, wp.z); dyn.watcher.rotation.y = Math.atan2(state.player.x - w.x, state.player.y - w.y); dyn.watcher.rotation.x = .08; const gg = dyn.watcher.userData.aura; if (gg) gg.material.opacity = w.state === 'chase' ? .26 + .1 * Math.sin(time * 7) : .05; } else dyn.watcher.visible = false; }
      // 融合版敌人：前摇红影、受击后仰、硬直踉跄、BOSS/精英放大；其余按楼层隐藏
      if (dyn.fusionMeshes) {
        const alive = new Set();
        for (const e of runtime.enemies || []) {
          if (!e || e.dead) continue;
          alive.add(e.uid);
          let mesh = dyn.fusionMeshes.get(e.uid);
          if (!mesh) {
            mesh = makeFusionMonster(e.defId);
            const aura = glowSprite(e.def && e.def.category === 'specter' ? 0xff5a4a : 0xff8c4a, e.boss ? 2.7 : 1.7, 0.12);
            aura.position.set(0, 1.2, 0.05); mesh.add(aura); mesh.userData.fusionAura = aura;
            g.add(mesh); dyn.fusionMeshes.set(e.uid, mesh);
          }
          const pos = K.apos(e.x, e.y, 0);
          const sameFloor = Math.abs(D.floorAtY(e.y) - f) <= 1;
          mesh.visible = sameFloor;
          if (sameFloor) {
            const hitSway = (e.hitFlash || 0) > 0 ? Math.sin(time * 48) * (e.hitFlash || 0) * 0.1 : 0;
            const stagger = e.state === 'stagger' ? 1 : 0;
            const tele = e.state === 'telegraph' ? 1 + Math.sin(time * 26) * 0.035 : 1;
            const sinceAtk = e.lastAttackAt ? (Date.now() - e.lastAttackAt) / 1000 : 9;
            const lunge = e.state === 'recover' && sinceAtk < 0.3 ? Math.sin((0.3 - sinceAtk) / 0.3 * Math.PI) : 0;
            const dxp = state.player.x - e.x, dyp = state.player.y - e.y, dlen = Math.hypot(dxp, dyp) || 1;
            const lx = dxp / dlen * lunge * 0.82; const lz = dyp / dlen * lunge * 0.82;
            const sc = (e.boss ? 1.28 : e.elite ? 1.13 : 0.98) * (e.enraged ? 1.06 : 1);
            mesh.position.set(pos.x + hitSway + lx, pos.y + Math.sin(time * 2.1 + (e.phase || 0)) * 0.025 - (stagger ? 0.08 : 0) - lunge * 0.05, pos.z + lz);
            mesh.rotation.y = Math.atan2(state.player.x - e.x, state.player.y - e.y);
            mesh.rotation.x = e.state === 'stagger' ? -0.32 : e.state === 'telegraph' ? -0.24 : lunge > 0 ? 0.26 * lunge : 0.05;
            mesh.rotation.z = hitSway * 0.4 + (e.state === 'telegraph' ? Math.sin(time * 31) * 0.025 : 0);
            mesh.scale.set(sc, sc * tele, sc);
            const parts = mesh.userData.parts;
            if (parts) {
              const swing = e.state === 'telegraph' ? Math.min(1, (e.attackT || 0) / Math.max(0.18, e.windup || 0.6)) : (e.state === 'recover' && sinceAtk < 0.32 ? 1 - sinceAtk / 0.32 : 0);
              parts.arms.forEach((arm, i) => { arm.rotation.x = (arm.userData.baseX || 0) - swing * (e.state === 'telegraph' ? 1.1 : -1.55); arm.rotation.z = (arm.userData.baseZ || 0) + (i % 2 ? -1 : 1) * swing * 0.3; });
              parts.legs.forEach((leg, i) => { leg.rotation.x = (leg.userData.baseX || 0) + Math.sin(time * 11 + i * Math.PI) * (e.alerted ? 0.55 : 0.25); leg.rotation.z = leg.userData.baseZ || 0; });
              if (parts.body) parts.body.scale.y = 1 + Math.sin(time * 3.2 + (e.phase || 0)) * 0.045 + (e.defId === 'chonglou' ? Math.sin(time * 6) * 0.06 : 0);
            }
            const au = mesh.userData.fusionAura;
            if (au) au.material.opacity = Math.min(0.75, (e.alerted ? 0.26 + 0.1 * Math.sin(time * 7 + (e.phase || 0)) : 0.05) + (e.hitFlash || 0) * 0.35 + (e.state === 'telegraph' ? 0.16 : 0));
          }
        }
        for (const [uid, mesh] of dyn.fusionMeshes) {
          if (!alive.has(uid)) { g.remove(mesh); dyn.fusionMeshes.delete(uid); }
        }
      }
      // 交互标记
      const activeApi = window.__WMRS__ && window.__WMRS__.isInteractableActive;
      dyn.markers.forEach((m, i) => { const on = activeApi ? !!activeApi(m.userData.itId) : false; m.visible = on; if (on) { m.position.y = m.userData.baseY + Math.sin(time * 2.5 + i * 1.3) * .055; m.rotation.y = time * 1.2; } });
      dyn.echoes.forEach((m, i) => { const on = !state.echoes.includes(m.userData.echoId) && state.flashlight && state.battery > 0; m.visible = on; if (on) { m.position.y = m.userData.baseY + Math.sin(time * 2.1 + i) * .05; m.rotation.y = -time * .8; } });
      // 门厅/走廊声控灯 & 走廊蜡烛？保持
    }
    return { id: 'apartment', group: g, update, setFloorVisible, zoneGlow, floors, dyn };
  };

  // 公开给测试与调试
  window.Game3DKit.apartment = { X, Z, baseOf };
})();
