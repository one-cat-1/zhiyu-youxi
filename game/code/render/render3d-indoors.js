/* ============================================================
   融合版 · 表世界建筑室内 3D 场景（1200×800 像素 = 30m×20m）
   每个房屋/场站通过 D.INTERIORS[id] 取同一套坐标模板：
   第一人称可自由行走、真实碰撞、可近距离使用的玩法热点（试镜机、举升机、终端、病床、档案架…）。
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData;
  const IS = 0.025, CX = 600, CY = 400;
  function ipos(px, py, h) { const T = window.THREE; return new T.Vector3((px - CX) * IS, h || 0, (py - CY) * IS); }
  window.Game3DIndoor = { currentId: null };
  window.Game3DBuilders = window.Game3DBuilders || {};
  window.Game3DBuilders.indoor = function () {
    const T = window.THREE, K = window.Game3DKit, box = K.box, cyl = K.cyl, sph = K.sph, plane = K.plane, floorPlane = K.floorPlane;
    const lam = K.lam, bas = K.bas, glowSprite = K.glowSprite, signMesh = K.signMesh, makeMarker = K.makeMarker;
    const id = window.Game3DIndoor.currentId || 'home';
    const I = (D.INTERIORS && D.INTERIORS[id]) || D.INTERIORS.home;
    const X = px => (px - CX) * IS, Z = py => (py - CY) * IS, W = px => px * IS;
    const accent = new T.Color(I.accent || '#c79b72').getHex();
    const g = new T.Group(); g.name = 'indoor-' + id;
    const dyn = { markers: [], glows: [], hotspotDefs: I.hotspots.slice(), hotspots: I.hotspots.slice(), lights: [], title: I.title, type: I.type };

    // 房间尺寸与风格配色
    const palettes = {
      home: { floor: 0x5b4433, wall: 0x6b5a4e, trim: 0x3a2e27, accent: 0xe7b67b, floorKind: 'wood' },
      apartment: { floor: 0x4c4a47, wall: 0x7a7066, trim: 0x393631, accent: 0xdbb182, floorKind: 'tile' },
      villa: { floor: 0x4e382a, wall: 0x655043, trim: 0x2e221d, accent: 0xe2a462, floorKind: 'wood' },
      clinic: { floor: 0x9ca6a5, wall: 0xb6c0bd, trim: 0x657478, accent: 0x9ed9e7, floorKind: 'tile' },
      cafe: { floor: 0x5a4130, wall: 0x7a6551, trim: 0x35271f, accent: 0xf0b36e, floorKind: 'wood' },
      archive: { floor: 0x554638, wall: 0x6d6050, trim: 0x3a2f25, accent: 0xd8b987, floorKind: 'wood' },
      shop: { floor: 0x55504a, wall: 0x766b60, trim: 0x39332d, accent: 0xf0bd78, floorKind: 'concrete' },
      garage: { floor: 0x43494b, wall: 0x5d6466, trim: 0x292f31, accent: 0xf0aa58, floorKind: 'concrete' },
      office: { floor: 0x4c5258, wall: 0x69757d, trim: 0x30383e, accent: 0x9fc8df, floorKind: 'tile' },
      school: { floor: 0x5a5042, wall: 0x8d8573, trim: 0x453b2f, accent: 0xd0c79e, floorKind: 'tile' },
      theater: { floor: 0x3e2a28, wall: 0x5e3432, trim: 0x2a1a19, accent: 0xf09a8d, floorKind: 'wood' },
      studio: { floor: 0x3c3d3f, wall: 0x555a5d, trim: 0x272a2c, accent: 0xe8a181, floorKind: 'concrete' },
      lab: { floor: 0x3e494f, wall: 0x566773, trim: 0x26323a, accent: 0x8cdce8, floorKind: 'tile' },
      warehouse: { floor: 0x4e504d, wall: 0x62635d, trim: 0x333532, accent: 0xe2b579, floorKind: 'concrete' },
      station: { floor: 0x55514c, wall: 0x76726a, trim: 0x38342f, accent: 0xefc17c, floorKind: 'tile' }
    };
    const pal = palettes[I.type] || palettes.shop;
    const wallMat = lam(pal.wall), trimMat = lam(pal.trim), floorM = floorPal(pal);

    // 地面、墙体、天花板与窗光
    function floorPal(p) {
      try { return K.floorMat(p.floorKind || 'wood', 27, 17, 2.4); } catch (e) { return lam(p.floor); }
    }
    floorPlane(g, 27.2, 17.2, floorM, 0, 0, 0);
    // 地面拼接线 / 地毯
    box(g, 27.2, .12, .24, trimMat, 0, .06, Z(68)); box(g, 27.2, .12, .24, trimMat, 0, .06, Z(735));
    box(g, .24, .12, 17, trimMat, X(72), .06, 0); box(g, .24, .12, 17, trimMat, X(1128), .06, 0);
    // 北墙 / 东墙 / 西墙 / 南墙（中间留 2.4m 宽门洞）
    box(g, 27.6, 3.15, .3, wallMat, 0, 1.575, Z(66));
    box(g, .3, 3.15, 17.2, wallMat, X(70), 1.575, 0);
    box(g, .3, 3.15, 17.2, wallMat, X(1130), 1.575, 0);
    box(g, 10.6, 3.15, .3, wallMat, X(70) + 10.6 / 2, 1.575, Z(746));
    box(g, 10.6, 3.15, .3, wallMat, X(1130) - 10.6 / 2, 1.575, Z(746));
    box(g, 3.6, 1.1, .3, wallMat, 0, 2.6, Z(746));
    // 踢脚线
    box(g, 27, .3, .1, trimMat, 0, .15, Z(72)); box(g, .1, .3, 16.6, trimMat, X(76), .15, 0); box(g, .1, .3, 16.6, trimMat, X(1124), .15, 0);
    // 天花板 + 梁
    const ceiling = floorPlane(g, 27.2, 17.2, lam(0x272522), 0, 3.12, 0); ceiling.rotation.x = Math.PI / 2;
    for (const z of [-5.8, -1.9, 2.0, 5.9]) box(g, 27, .16, .28, trimMat, 0, 2.98, z);
    // 发光顶灯（金属框 + 暖色发光片 + 光晕）
    for (const p of [[-7.2, -3.6], [0, -3.8], [7.2, -3.6], [-6.6, 3.2], [6.6, 3.2]]) {
      box(g, 2.6, .12, .72, lam(0x202428), p[0], 2.86, p[1]); box(g, 2.3, .05, .5, bas(pal.accent), p[0], 2.78, p[1]);
      const sp = glowSprite(pal.accent, 4.2, .42); sp.position.set(p[0], 2.68, p[1]); g.add(sp); dyn.glows.push({ sp, base: .42, ph: dyn.glows.length * 1.4 });
    }
    const mainLight = new T.PointLight(pal.accent, 1.15, 22, 2); mainLight.position.set(0, 2.65, -1.4); g.add(mainLight); dyn.lights.push(mainLight);
    const fillLight = new T.PointLight(0xffd6aa, .45, 15, 2); fillLight.position.set(0, 2.2, 4.2); g.add(fillLight); dyn.lights.push(fillLight);
    // 北墙窗（室内看得到昼夜变化的发光窗）
    for (const wx of [-8.4, 0, 8.4]) {
      box(g, 2.6, 2.0, .08, lam(0x1b2833), wx, 1.72, Z(80) + .04);
      box(g, 2.38, 1.78, .05, bas(0x5f86a2, { transparent: true, opacity: .55 }), wx, 1.72, Z(80) + .09);
      box(g, .08, 1.8, .08, trimMat, wx, 1.72, Z(80) + .12); box(g, 2.4, .08, .08, trimMat, wx, 1.72, Z(80) + .12);
    }
    // 门头招牌
    const title = signMesh({ lines: [{ text: I.title, size: I.title.length > 13 ? 54 : 66, color: '#f3dfbe', glow: true }], w: 900, h: 150, bg: 'rgba(9,10,13,.93)', border: 'rgba(225,181,115,.55)', mw: 6.2, mh: 1.03 });
    title.position.set(0, 2.48, Z(82)); g.add(title); dyn.signs = [title];

    // ---------- 家具与场景物件辅助 ----------
    function rect(c) { return { cx: X(c.x + c.w / 2), cz: Z(c.y + c.h / 2), w: W(c.w), d: W(c.h), px: c.x + c.w / 2, py: c.y + c.h / 2 }; }
    function table(cxPx, cyPx, w, d, h, topCol, legCol) {
      const r = W(w), dd = W(d), x = X(cxPx), z = Z(cyPx);
      box(g, r, .1, dd, lam(topCol || 0x5a4332), x, h, z);
      for (const sx of [-r * .42, r * .42]) for (const sz of [-dd * .38, dd * .38]) box(g, .12, h, .12, lam(legCol || 0x2e2620), x + sx, h / 2, z + sz);
    }
    function chair(cxPx, cyPx, col, ry) {
      const x = X(cxPx), z = Z(cyPx), cg = new T.Group(); cg.position.set(x, 0, z); cg.rotation.y = ry || 0;
      box(cg, .56, .09, .56, lam(col || 0x4b3b31), 0, .55, 0); box(cg, .56, .64, .1, lam(col || 0x4b3b31), 0, .88, .25);
      for (const sx of [-.22, .22]) for (const sz of [-.22, .22]) box(cg, .07, .55, .07, lam(0x2c2520), sx, .27, sz);
      g.add(cg);
    }
    function shelf(px0, py0, px1, py1, h, col, variant) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, h, d, lam(col || 0x3b3028), x, h / 2, z);
      const rows = Math.max(2, Math.round(h / 1.05));
      for (let r = 0; r < rows; r++) {
        const yy = .35 + r * (h - .45) / (rows - 1);
        box(g, w - .2, .07, d + .08, lam(0x231c17), x, yy - .3, z + d * .1);
        if (variant === 'books') for (let k = 0; k < 8; k++) { if ((k + r) % 3 === 0) continue; box(g, .16 + (k % 3) * .04, .36, .12, lam([0x8d4d40, 0x4e6270, 0x89734e, 0x5e6e55][(k + r) % 4]), x - w * .38 + k * (w - .4) / 7, yy - .08, z + d * .15); }
        else if (variant === 'goods') for (let k = 0; k < 6; k++) box(g, .28, .26, .26, lam([0xc19b6b, 0x8f5e51, 0x65777f, 0xc8b57f][(k + r) % 4]), x - w * .36 + k * (w - .42) / 5, yy - .08, z + d * .12);
      }
    }
    function bed(px0, py0, px1, py1, sheetCol, frameCol) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, .32, d, lam(frameCol || 0x3b2d25), x, .32, z); box(g, w - .18, .23, d - .18, lam(sheetCol || 0xd6c9b4), x, .58, z);
      box(g, w - .3, .16, .62, lam(0xe8dfd0), x, .78, z - d * .32); box(g, w - .3, .36, d * .52, lam(0x7e5b4d), x, .82, z + d * .21);
    }
    function counter(px0, py0, px1, py1, h, col, topCol) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, h, d, lam(col || 0x4b382c), x, h / 2, z); box(g, w + .2, .12, d + .2, lam(topCol || 0x8f6d4d), x, h + .06, z);
    }
    function monitor(xPx, yPx, zPx, yM, wPx, col) {
      box(g, W(wPx), W(wPx) * .56, .12, lam(0x12171b), X(xPx), yM, Z(zPx));
      box(g, W(wPx) - .18, W(wPx) * .56 - .18, .06, bas(col || 0x7dbac9), X(xPx), yM, Z(zPx) + .08);
    }
    function crate(px0, py0, px1, py1, h, col) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, h, d, lam(col || 0x765a42), x, h / 2, z); box(g, w + .08, .1, d + .08, lam(0x3c2a1e), x, h * .48, z);
      for (const sx of [-w * .38, w * .38]) box(g, .1, h, d + .1, lam(0x3c2a1e), x + sx, h / 2, z);
    }
    function simpleCar(cxPx, cyPx, col, scale) {
      const cg = new T.Group(); cg.position.set(X(cxPx), 0, Z(cyPx)); cg.scale.setScalar(scale || 1);
      box(cg, 4.4, .58, 1.9, lam(col || 0xb34b42), 0, .72, 0); box(cg, 2.35, .55, 1.72, lam(col || 0xb34b42), -.22, 1.25, 0);
      box(cg, 2.15, .3, 1.74, lam(0x1c313d), -.22, 1.32, 0);
      for (const sx of [-1.35, 1.35]) for (const sz of [-.92, .92]) { const w = cyl(cg, .38, .38, .24, lam(0x111519), sx, .4, sz, 14); w.rotation.x = Math.PI / 2; }
      box(cg, .06, .2, 1.05, bas(0xffe5ae), 2.22, .74, 0); box(cg, .06, .18, .95, bas(0xd4544f), -2.22, .72, 0);
      g.add(cg); return cg;
    }
    function roundTable(cxPx, cyPx, rPx, col) {
      const x = X(cxPx), z = Z(cyPx);
      cyl(g, W(rPx), W(rPx), .1, lam(col || 0x5a4332), x, .82, z, 18); cyl(g, .09, .13, .8, lam(0x2e2520), x, .4, z, 8);
      cyl(g, .1, .2, .06, lam(0xd2c5a2), x, .91, z, 12);
    }
    function plant(xPx, yPx) {
      cyl(g, .32, .42, .48, lam(0x57483b), X(xPx), .24, Z(yPx), 10);
      for (let i = 0; i < 5; i++) { const s = sph(g, .28 + (i % 2) * .07, lam(i % 2 ? 0x3d6549 : 0x4f7a56), X(xPx) + Math.cos(i * 1.4) * .25, .8 + i * .2, Z(yPx) + Math.sin(i * 1.4) * .25, 1, 1.25, 1); }
    }
    function cameraUnit(xPx, yPx, col) {
      const cg = new T.Group(); cg.position.set(X(xPx), 0, Z(yPx));
      for (let i = 0; i < 3; i++) { const leg = cyl(cg, .035, .04, 1.35, lam(0x232a2e), Math.cos(i * 2.09) * .3, .62, Math.sin(i * 2.09) * .3, 6); leg.rotation.z = Math.cos(i * 2.09) * .32; leg.rotation.x = -Math.sin(i * 2.09) * .32; }
      box(cg, .55, .36, .82, lam(0x1c2328), 0, 1.46, 0); box(cg, .26, .26, .34, lam(0x0f1418), 0, 1.46, .55); cyl(cg, .15, .19, .2, lam(0x262f35), 0, 1.46, .78, 12);
      const rec = sph(cg, .07, bas(0xff5c54), .2, 1.56, .1); const sp = glowSprite(col || 0xffc880, 1.4, .4); sp.position.set(0, 1.55, .5); cg.add(sp);
      g.add(cg); return cg;
    }
    function paintFloorMat(px, py, wpx, dpx, color, op) { floorPlane(g, W(wpx), W(dpx), lam(color, { transparent: true, opacity: op || .8 }), X(px), .012, Z(py)); }

    // ---------- 各类型室内布置（按 colliders 对应固定家具） ----------
    const C = I.colliders.map(rect);
    const type = I.type;
    if (type === 'home') {
      if (C[0]) bed(I.colliders[0].x, I.colliders[0].y, I.colliders[0].x + I.colliders[0].w, I.colliders[0].y + I.colliders[0].h, 0xd5c8b2, 0x3b2c23);
      if (C[1]) { counter(I.colliders[1].x, I.colliders[1].y, I.colliders[1].x + I.colliders[1].w, I.colliders[1].y + I.colliders[1].h, .78, 0x4a3528, 0x7e5c3e); box(g, 2.4, 1.35, .18, lam(0x11161b), C[1].cx + .2, 1.14, C[1].cz - .15); box(g, 2.1, 1.12, .08, bas(0x243845), C[1].cx + .2, 1.14, C[1].cz - .03); box(g, .1, .7, .1, lam(0x333b40), C[1].cx - 3.4, .82, C[1].cz + .4); }
      if (C[2]) { box(g, C[2].w, 2.35, C[2].d, lam(0x49362c), C[2].cx, 1.175, C[2].cz); for (const sx of [-.65, 0, .65]) box(g, .08, 2.22, C[2].d + .06, lam(0x2b211b), C[2].cx + sx, 1.18, C[2].cz + .03); box(g, .06, .08, C[2].d + .08, lam(0xb59a67), C[2].cx - .12, 1.28, C[2].cz + .04); box(g, .06, .08, C[2].d + .08, lam(0xb59a67), C[2].cx + .12, 1.28, C[2].cz + .04); }
      if (C[3]) shelf(I.colliders[3].x, I.colliders[3].y, I.colliders[3].x + I.colliders[3].w, I.colliders[3].y + I.colliders[3].h, 2.0, 0x3a3029, 'goods');
      // 游戏头盔基座（热点 h_helmet 在 600,350）
      cyl(g, .42, .5, .9, lam(0x30363a), X(600), .45, Z(250), 14); sph(g, .3, lam(0x9ba8a9), X(600), 1.18, Z(250), 1, .9, 1.1); box(g, .52, .1, .2, bas(0xff6b60), X(600), 1.25, Z(250) + .25);
      const gl = glowSprite(0xff5c50, 1.7, .45); gl.position.set(X(600), 1.25, Z(250)); g.add(gl); dyn.glows.push({ sp: gl, base: .45, ph: 2.1 });
      paintFloorMat(600, 500, 520, 190, 0x6b4a3d, .55); chair(400, 470, 0x5b4033, .4); chair(810, 470, 0x5b4033, -.4);
      box(g, 2.3, 1.6, .08, lam(0x35404a), X(1060), 1.25, Z(300)); box(g, 2.05, 1.35, .05, bas(0x6b8b9e), X(1060), 1.25, Z(300) + .06);
    } else if (type === 'garage') {
      paintFloorMat(690, 330, 760, 390, 0x343a3d, .85);
      for (const yy of [180, 485]) { box(g, 7.8, .16, .26, lam(0x8f999b), X(690), .08, Z(yy)); } // 举升机轨道
      simpleCar(690, 330, [0xb24c42, 0x43677c, 0xc7a35c, 0x455e50][id.length % 4], .86).position.y = .18;
      for (const xx of [540, 840]) box(g, .24, 2.0, .24, lam(0xe0a542), X(xx), 1.0, Z(330));
      if (C[1]) { shelf(I.colliders[1].x, I.colliders[1].y, I.colliders[1].x + I.colliders[1].w, I.colliders[1].y + I.colliders[1].h, 2.2, 0x333a3e, 'goods'); for (let k = 0; k < 5; k++) box(g, .07, .8 + k * .12, .08, lam(0xa7b3b5), X(870 + k * 28), 1.7, Z(260)); }
      if (C[2]) { counter(I.colliders[2].x, I.colliders[2].y, I.colliders[2].x + I.colliders[2].w, I.colliders[2].y + I.colliders[2].h, .88, 0x40484c, 0x7b8587); box(g, .5, .3, .36, lam(0xd08c47), X(235), 1.07, Z(230)); box(g, .34, .34, .38, lam(0x22282c), X(180), 1.05, Z(230)); }
      monitor(1080, 118, 76, 2.1, 120, 0x7dc2d1);
    } else if (type === 'clinic') {
      for (const ix of [0, 1]) if (C[ix]) bed(I.colliders[ix].x, I.colliders[ix].y, I.colliders[ix].x + I.colliders[ix].w, I.colliders[ix].y + I.colliders[ix].h, 0xe8eeee, 0x66777a);
      if (C[2]) { shelf(I.colliders[2].x, I.colliders[2].y, I.colliders[2].x + I.colliders[2].w, I.colliders[2].y + I.colliders[2].h, 2.1, 0x6c7e81, 'goods'); box(g, 1.1, .6, .06, bas(0x8edbe8), X(920), 2.2, Z(250)); }
      if (C[3]) { counter(I.colliders[3].x, I.colliders[3].y, I.colliders[3].x + I.colliders[3].w, I.colliders[3].y + I.colliders[3].h, .8, 0x637779, 0xbfd8d7); monitor(900, 118, 430, 1.35, 110, 0x8fe0ef); }
      box(g, 1.4, .45, .1, lam(0xd3e7e5), X(600), 2.35, Z(80)); box(g, .45, 1.1, .1, bas(0xe2635a), X(600), 2.25, Z(80) + .07); box(g, .95, .28, .1, bas(0xe2635a), X(600), 2.25, Z(80) + .07);
      plant(1040, 560);
    } else if (type === 'cafe') {
      if (C[0]) { counter(I.colliders[0].x, I.colliders[0].y, I.colliders[0].x + I.colliders[0].w, I.colliders[0].y + I.colliders[0].h, 1.0, 0x4c3527, 0x896140); box(g, 1.2, .8, .7, lam(0x8f3b32), X(360), 1.46, Z(190)); box(g, .8, .4, .06, bas(0xffc37a), X(360), 1.48, Z(190) + .39); }
      if (C[1]) roundTable(C[1].px, C[1].py, 125, 0x5c4230);
      if (C[2]) roundTable(C[2].px, C[2].py, 115, 0x5c4230);
      for (const p of [[650, 340], [850, 340], [700, 570], [960, 570]]) chair(p[0], p[1], 0x4c392d, p[0] < 760 ? -.9 : .9);
      for (const lx of [-9, -3, 3, 9]) { box(g, .1, .8, .1, lam(0x2b211c), lx, 2.25, Z(100)); const gl = glowSprite(0xffa45e, 1.5, .42); gl.position.set(lx, 2.05, Z(100)); g.add(gl); dyn.glows.push({ sp: gl, base: .42, ph: lx }); }
    } else if (type === 'archive') {
      shelf(150, 120, 550, 225, 2.5, 0x3a2d23, 'books'); shelf(580, 120, 1040, 225, 2.5, 0x3a2d23, 'books'); shelf(150, 410, 330, 560, 2.2, 0x3a2d23, 'books');
      if (C[1]) { table(I.colliders[1].x + I.colliders[1].w / 2, I.colliders[1].y + I.colliders[1].h / 2, I.colliders[1].w, I.colliders[1].h, .82, 0x5d4330, 0x2f231c); for (let k = 0; k < 5; k++) box(g, .5, .05, .66, lam(0xd8caa9), C[1].cx - 2.2 + k * 1.1, .9, C[1].cz + (k % 2) * .22); monitor(C[1].cx + .8, 0, C[1].cz - .2, 1.35, 86, 0xc5ddcf); }
      for (const lx of [-7, 0, 7]) { const gl = glowSprite(0xffd79b, 2.4, .32); gl.position.set(lx, 2.35, -5.8); g.add(gl); }
      paintFloorMat(600, 620, 540, 140, 0x593b35, .65);
    } else if (type === 'shop') {
      if (C[0]) { counter(I.colliders[0].x, I.colliders[0].y, I.colliders[0].x + I.colliders[0].w, I.colliders[0].y + I.colliders[0].h, .95, 0x4c3629, 0x9b774d); box(g, .55, .5, .42, lam(0x1d2429), X(350), 1.33, Z(225)); box(g, .36, .26, .08, bas(0x95d6dc), X(350), 1.42, Z(225) + .2); box(g, 1.0, .08, .52, lam(0xd2bd91), X(300), 1.13, Z(260)); }
      if (C[1]) shelf(I.colliders[1].x, I.colliders[1].y, I.colliders[1].x + I.colliders[1].w, I.colliders[1].y + I.colliders[1].h, 2.35, 0x3d3128, 'goods');
      if (C[2]) { crate(I.colliders[2].x, I.colliders[2].y + 50, I.colliders[2].x + I.colliders[2].w * .48, I.colliders[2].y + I.colliders[2].h, 1.45, 0x806046); crate(I.colliders[2].x + I.colliders[2].w * .52, I.colliders[2].y + 70, I.colliders[2].x + I.colliders[2].w, I.colliders[2].y + I.colliders[2].h, 1.1, 0x6c5140); }
      for (const lx of [-8, -2.5, 3, 8.5]) { box(g, .08, .04, 3.4, lam(0x2b2420), X(lx * 100 + 600), 2.8, 0); for (const pz of [-3.5, 0, 3.5]) { const gl = glowSprite(0xffbf78, 1.25, .38); gl.position.set(lx, 2.66, pz); g.add(gl); dyn.glows.push({ sp: gl, base: .38, ph: lx + pz }); } }
      plant(1060, 600);
    } else if (type === 'office') {
      for (let i = 0; i < Math.min(3, C.length); i++) { const c = C[i]; if (c.py > 400) continue; table(c.px, c.py, I.colliders[i].w * .84, I.colliders[i].h * .72, .8, 0x4b3e34, 0x2a2420); monitor(c.px, 0, c.py - 42, 1.36, 110, 0x8ad3e0); box(g, .55, .4, .5, lam(0x5e4936), c.cx + (i % 2 ? .9 : -.9), 1.0, c.cz + .1); chair(c.px - 20, c.py + 170, 0x2e3338, Math.PI); }
      if (C[3]) shelf(I.colliders[3].x, I.colliders[3].y, I.colliders[3].x + I.colliders[3].w, I.colliders[3].y + I.colliders[3].h, 1.9, 0x3a3f44, 'books');
      paintFloorMat(600, 560, 600, 150, 0x464d53, .55); table(600, 560, 320, 110, .76, 0x4b3e34, 0x2a2420); plant(1050, 600);
    } else if (type === 'school') {
      shelf(180, 140, 960, 280, 1.05, 0x3b3028, 'none'); // 课桌排
      for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) { const px = 250 + k * 135, py = 195 + row * 60; box(g, 1.0, .08, .58, lam(row ? 0x6d533e : 0x765a43), X(px), .78, Z(py)); for (const sx of [-.36, .36]) for (const sz of [-.2, .2]) box(g, .06, .74, .06, lam(0x2b2520), X(px) + sx, .37, Z(py) + sz); if ((k + row) % 2 === 0) box(g, .36, .05, .26, lam(0xd6caa5), X(px), .84, Z(py + 10)); }
      if (C[1]) { table(I.colliders[1].x + I.colliders[1].w / 2, I.colliders[1].y + I.colliders[1].h / 2, I.colliders[1].w, I.colliders[1].h, .84, 0x5a4332, 0x2d241e); monitor(C[1].cx, 0, C[1].cz - .4, 1.38, 90, 0xa9c7a4); }
      box(g, 7.8, 1.9, .1, lam(0x22332e), 0, 1.95, Z(82)); box(g, 7.4, 1.55, .05, lam(0x2f4a43), 0, 1.95, Z(82) + .07); for (let k = 0; k < 3; k++) box(g, 2.2 - k * .4, .06, .04, bas(0xd2d1bc), -2.2 + k * .5, 2.35 - k * .35, Z(82) + .12);
      for (const wx of [-8, 0, 8]) { box(g, 2.1, 1.95, .08, lam(0x1d2b31), wx, 1.85, Z(742)); box(g, 1.9, 1.72, .05, bas(0x7293a4, { transparent: true, opacity: .45 }), wx, 1.85, Z(742) - .05); }
      plant(1040, 590);
    } else if (type === 'theater') {
      if (C[0]) { box(g, W(640), .55, W(150), lam(0x3b2422), X(500), .28, Z(185)); box(g, W(640), .07, W(150), lam(0x5b3c2f), X(500), .59, Z(185)); paintFloorMat(500, 185, 620, 140, 0x462521, .85); for (const sx of [-14, 14, -9, 9]) { box(g, 1.8, 2.7, .18, lam(0x7f202d), X(500) + sx, 2.05, Z(125)); box(g, .55, 2.2, .4, lam(0x63202a), X(500) + sx + .7, 1.95, Z(135)); } }
      for (let i = 0; i < 4; i++) box(g, .8, .72, .7, lam(0x633333), X(905 + i * 36), .46, Z(240)); // 座椅排
      cameraUnit(700, 470, 0xff9b8b);
      const stageGlow = glowSprite(0xffb49a, 7.5, .26); stageGlow.position.set(X(500), 2.5, Z(210)); g.add(stageGlow); dyn.glows.push({ sp: stageGlow, base: .26, ph: 1.3 });
    } else if (type === 'studio') {
      if (C[0]) { box(g, W(240), 2.9, .16, lam(0x1d5b42), X(240), 1.5, Z(125 + 80)); box(g, W(240), 2.9, .16, lam(0x267654), X(240), 1.5, Z(112)); }
      cameraUnit(590, 400, 0xffbb8e);
      if (C[2]) { box(g, C[2].w, 2.1, C[2].d, lam(0x3b3029), C[2].cx, 1.05, C[2].cz); for (let k = 0; k < 7; k++) { box(g, .2, 1.0, .16, lam([0x9a3e4d, 0x445c70, 0x6f5a80, 0xb08a54][k % 4]), C[2].cx - 2.2 + k * .7, 1.45, C[2].cz + .35); } }
      for (const p of [[380, 160], [860, 170], [960, 410]]) { cyl(g, .36, .44, .1, lam(0x262b2f), X(p[0]), 2.05, Z(p[1]), 10); cyl(g, .05, .05, 1.2, lam(0x343b40), X(p[0]), 2.45, Z(p[1]), 8); const gl = glowSprite(0xffe1b1, 3.6, .48); gl.position.set(X(p[0]), 1.72, Z(p[1])); g.add(gl); dyn.glows.push({ sp: gl, base: .48, ph: p[0] * .01 }); }
      paintFloorMat(600, 480, 420, 180, 0x432f2d, .55); chair(860, 500, 0x5b4033, -.6);
    } else if (type === 'lab') {
      for (let i = 0; i < 3; i++) { const c = C[i]; if (!c) continue; table(c.px, c.py, I.colliders[i].w * .9, I.colliders[i].h * .78, .84, 0x414a50, 0x262d32); monitor(c.px - 1.2, 0, c.py - 20, 1.38, 92, 0x7ed9eb); monitor(c.px + .9, 0, c.py - 20, 1.38, 92, 0x9be0d0); box(g, .5, .3, .32, lam(0x1e262b), c.cx + 1.9, 1.03, c.cz + .2); box(g, .3, .42, .3, bas(0x83e0cc, { transparent: true, opacity: .65 }), c.cx + 1.45, 1.1, c.cz + .2); }
      if (C[3]) { paintFloorMat(C[3].px, C[3].py, I.colliders[3].w, I.colliders[3].h, 0x2e4148, .85); box(g, .7, 1.25, .7, lam(0x273239), C[3].cx, .62, C[3].cz); box(g, .55, .8, .55, lam(0xb2c2c6), C[3].cx, 1.55, C[3].cz); cyl(g, .1, .15, 1.6, lam(0x75878c), C[3].cx + .6, 1.9, C[3].cz, 10); const gl = glowSprite(0x84edf4, 2.4, .42); gl.position.set(C[3].cx, 2.1, C[3].cz); g.add(gl); dyn.glows.push({ sp: gl, base: .42, ph: 2.2 }); }
      for (const px of [-8, 0, 8]) { box(g, .18, .08, 7.2, lam(0x7fd7e3, { transparent: true, opacity: .5 }), px, 2.86, 0); }
    } else if (type === 'warehouse') {
      for (let i = 0; i < 3; i++) { if (!C[i]) continue; if (i < 2) crate(I.colliders[i].x + 10, I.colliders[i].y + 20, I.colliders[i].x + I.colliders[i].w - 10, I.colliders[i].y + I.colliders[i].h - 10, 2.1, i ? 0x665446 : 0x765d47); else shelf(I.colliders[i].x, I.colliders[i].y, I.colliders[i].x + I.colliders[i].w, I.colliders[i].y + I.colliders[i].h, 2.5, 0x3c3731, 'goods'); }
      if (C[3]) { crate(I.colliders[3].x + 20, I.colliders[3].y + 30, I.colliders[3].x + I.colliders[3].w * .55, I.colliders[3].y + I.colliders[3].h, 1.35, 0x6e5642); crate(I.colliders[3].x + I.colliders[3].w * .56, I.colliders[3].y + 70, I.colliders[3].x + I.colliders[3].w, I.colliders[3].y + I.colliders[3].h, 1.0, 0x584838); }
      for (let k = 0; k < 3; k++) { box(g, 3.6, .12, 3.8, lam(0x423c34), -8 + k * 8, 2.7, 0); const gl = glowSprite(0xffd192, 2.6, .36); gl.position.set(-8 + k * 8, 2.45, 0); g.add(gl); dyn.glows.push({ sp: gl, base: .36, ph: k }); }
      for (const px of [430, 1060]) { const fl = cyl(g, .18, .22, .08, lam(0x1d2021), X(px), .05, Z(430), 10); }
    } else if (type === 'station') {
      for (let i = 0; i < 2; i++) if (C[i]) { const c = C[i]; box(g, c.w, .15, .52, lam(0x58606a), c.cx, .6, c.cz); box(g, c.w, .85, .16, lam(0x4c545d), c.cx, .82, c.cz - .28); for (const sx of [-c.w * .4, c.w * .4]) box(g, .14, .55, .5, lam(0x2a3035), c.cx + sx, .28, c.cz); }
      if (C[2]) { counter(I.colliders[2].x, I.colliders[2].y, I.colliders[2].x + I.colliders[2].w, I.colliders[2].y + I.colliders[2].h, 1.12, 0x4d4842, 0x8d8272); box(g, C[2].w - .3, .9, .08, bas(0x8cb6c1, { transparent: true, opacity: .3 }), C[2].cx, 2.0, C[2].cz - 1.05); monitor(915, 0, 210, 2.4, 160, 0xf1c982); }
      box(g, 7.2, 1.3, .1, lam(0x172027), 0, 2.45, Z(82)); const stSign = signMesh({ text: '班次 · 城郊环线 · 末班车', size: 42, w: 760, h: 76, bg: 'rgba(7,15,20,.95)', border: 'rgba(222,174,108,.55)', color: '#f1d09a', mw: 5.4, mh: .54 }); stSign.position.set(0, 2.45, Z(82) + .08); g.add(stSign);
      for (let k = 0; k < 4; k++) { const gl = glowSprite(0xffcc89, 2.2, .36); gl.position.set(-8 + k * 5.3, 2.6, 0); g.add(gl); dyn.glows.push({ sp: gl, base: .36, ph: k * 1.2 }); }
    } else {
      // 居民客厅 / 老宅 / 其余通用布置
      for (let i = 0; i < C.length; i++) { const c = C[i]; if (i === 0 && I.colliders[i].w > 200) { box(g, c.w * .86, .55, c.d * .72, lam(0x5a4036), c.cx, .36, c.cz); box(g, c.w * .86, .65, .18, lam(0x4e372e), c.cx, .86, c.cz - c.d * .28); box(g, c.w * .3, .34, .5, lam(0x7d5b4a), c.cx - c.w * .24, .64, c.cz + .05); box(g, c.w * .3, .34, .5, lam(0x7d5b4a), c.cx + c.w * .24, .64, c.cz + .05); } else if (I.type === 'villa' && i === 1) { box(g, c.w * .62, 1.6, .3, lam(0x44352e), c.cx, .9, c.cz - c.d * .2); box(g, c.w * .38, .6, .1, bas(0xff995c), c.cx, .67, c.cz - c.d * .2 + .24); const gl = glowSprite(0xff8b4f, 3.2, .42); gl.position.set(c.cx, .9, c.cz); g.add(gl); dyn.glows.push({ sp: gl, base: .42, ph: 1.1 }); } else if (i === 2) table(c.px, c.py, I.colliders[i].w * .82, I.colliders[i].h * .7, .8, 0x5b4231, 0x2c231e); else shelf(I.colliders[i].x, I.colliders[i].y, I.colliders[i].x + I.colliders[i].w, I.colliders[i].y + I.colliders[i].h, 2.1, 0x3d322b, 'books'); }
      chair(650, 420, 0x4b392f, -1.1); plant(1050, 550);
    }
    // 个别类型共用的墙面小画 / 出口指示
    const exitGlow = glowSprite(0x8fd7c5, 2.2, .36); exitGlow.position.set(X(600), 1.4, Z(736)); g.add(exitGlow); dyn.glows.push({ sp: exitGlow, base: .36, ph: .7 });
    box(g, 1.9, 2.3, .16, lam(0x1a2227), 0, 1.15, Z(748)); box(g, 1.6, 2.05, .08, lam(0x3e4d54), 0, 1.08, Z(744)); box(g, .1, .34, .08, bas(0xdcc28f), .55, 1.15, Z(733));
    // 热点浮标：只放视觉锚点，靠近后 HUD 才出现一句 [E] 短提示
    I.hotspots.forEach((h, i) => {
      const mk = makeMarker(h.action === 'exit' ? 0x8fd7c5 : accent); const v = ipos(h.x, h.y, h.action === 'exit' ? 1.15 : 1.65); mk.position.copy(v);
      g.add(mk); dyn.markers.push({ mesh: mk, baseY: v.y, ph: i * 1.37, hotspot: h });
    });
    function update(state, sec, runtime, engine) {
      dyn.markers.forEach((m, i) => { m.mesh.position.y = m.baseY + Math.sin(sec * 2.2 + m.ph) * .06; m.mesh.rotation.y = sec * 1.1 + i; const near = state && Math.hypot(state.player.x - m.hotspot.x, state.player.y - m.hotspot.y) < 130; m.mesh.scale.setScalar(near ? 1.45 : 1); m.mesh.userData.glow.material.opacity = (near ? .85 : .42) + .15 * Math.sin(sec * 3 + i); });
      dyn.glows.forEach(gl => { const p = .88 + .12 * Math.sin(sec * 2.1 + gl.ph); gl.sp.material.opacity = gl.base * p; });
      dyn.lights.forEach((l, i) => { l.intensity = (i ? .45 : 1.15) * (.96 + .04 * Math.sin(sec * 3.1 + i)); });
    }
    return { id: 'indoor', group: g, update, dyn, interior: I };
  };
  window.Game3DKit = window.Game3DKit || {};
  window.Game3DKit.indoor = { ipos, IS };
})();
