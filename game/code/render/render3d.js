/* ============================================================
   完美人生：一号公寓 — 第一人称 3D 引擎（Three.js r128，离线本地包）
   坐标约定：数据的 x → 世界 X（东），数据的 y → 世界 Z（南）；
   公寓每层在 Y 轴堆叠，1F 在 Y=0，层高 3.3m；楼梯井每层有折返直跑楼梯。
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：2341 行 · 分区 5 · 小节 12 · 函数 68
   ── 分区 ──────────────────────────────────────────────────────
   玩家手持物与攻击手臂：所有形象共用；武器/道具真实握在手上 478 · 表世界 · 新沪老城区（第一人称 3D 大世界） 581
   ---------- 表世界都市人物生成器：男女老少、身高体型、脸型五官、肤色、发型与穿搭均按 seed 唯一生成 ---------- 583
   融合版 3D 城区：道路、建筑、公园、路灯、车流、行人与可驾驶车辆 1086 · 引擎核心 1689
   ── 小节 ──────────────────────────────────────────────────────
   比例与坐标 39 · 材质缓存 66 · 几何缓存 91 · 程序化 Canvas 贴图 119 · 文字招牌 / 海报 210 · 低多边形人物 252
   玩家初始内置模型（按 4 套参考形象的配色/轮廓用 makePerson 生成的低模；混元3D GLB 就绪后自动替换） 431 · 公共：动态交互标记 556
   表世界都市人物生成器：男女老少、身高体型、脸型五官、肤色、发型与穿搭均按 seed 唯一生成 583 · NPC 1509 · 双人联机：队友名牌 / 地面标记 / 混元3D GLB 模型 1894
   第三人称自己的角色：按所选形象加载混元 GLB（或内置初始低模）+ 动作状态机 2082
   ── 函数 ──────────────────────────────────────────────────────
   clamp 45 · hash 46 · aptZone 48 · aptElevAt 52 · fp 59 · apos 61 · rpos 62 · ipos 64 · lam 74 · bas 79
   phong 84 · lamTrans 87 · boxGeo 93 · cylGeo 94 · sphGeo 95 · box 98 · cyl 101 · sph 104 · plane 107 · floorPlane 110
   canvasTex 120 · mulberry 124 · grain 140 · relief 148 · clad 154 · moldings 169 · floorMat 183 · signTexture 213
   signMesh 234 · glowSprite 241 · makeMarker 246 · makePerson 255 · findByName 475 · makeHeldItemMesh 480
   makeHeldRig 511 · setRigItem 522 · heldDisplayId 530 · poseRig 538 · buildInteractMarkers 557
   buildEchoMarkers 570 · ensureScene 1699 · tuneResolution 1754 · captureShare 1777 · freezeStaticTransforms 1784
   applyCameraLighting 1794 · ensureBuilt 1800 · init 1807 · setCameraFromState 1813 · makePeerTag 1896
   tryEmbeddedAvatar 1907 · loadAvatarGltf 1936 · getPeerTemplate 1952 · jumpLift 1979 · isOneShotClip 1984
   pickPlayerClip 1985 · updatePeerLayer 2000 · updateSelfLayer 2083 · update 2156 · updateHeldVisuals 2194
   spawnDamageNumber 2223 · updateDamageNumbers 2235 · updateEnemyLabels 2252 · render 2298 · worldPos 2326
   enterIndoor 2327 · getRealDynamics 2329 · window.Game3D 2330 · window.Game3DKit 2334
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('render/render3d') : function () {};

  const D = window.GameData, THREE = window.THREE;
    if (!THREE) { console.error('Three.js 未加载：请确认 game/code/vendor/three.min.js 存在'); return; }
  window.Game3DBuilders = window.Game3DBuilders || {};

  // ---------- 比例与坐标 ----------
  const APT_S = 0.025, APT_H = 3.3, APT_WALL_H = APT_H - .16, APT_EYE = 1.62;
  const RW_S = 0.04, RW_EYE = 1.68;
  const IND_S = 0.025, IND_EYE = 1.62;
  const W = 1280, H = 720;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hash(n, k) { const s = Math.sin((n + 1) * 127.1 + (k + 1) * 311.7) * 43758.5453; return s - Math.floor(s); }

  function aptZone(x, y) {
    const f = D.floorAtY(y), t = D.floorTop(f);
    return { f, ly: y - t, base: (f - 1) * APT_H };
  }
  function aptElevAt(x, y) {
    const z = aptZone(x, y);
    // 每层楼梯井：本地 y=420..0 是一段向上到下一层的楼梯；10 楼北端没有楼梯口。
    if (z.f < 10 && x >= 1118 && z.ly < 420) return z.base + (1 - clamp(z.ly, 0, 420) / 420) * APT_H;
    return z.base;
  }
  // 建筑/静态装饰：按“某层 + 层内像素坐标 + 高度”得到世界坐标
  function fp(f, px, ly, h) { return new THREE.Vector3((px - 640) * APT_S, (f - 1) * APT_H + (h || 0), (ly - 300) * APT_S); }
  // 运行时实体/交互物：按全局像素坐标自动判断楼层/楼梯高度
  function apos(x, y, h) { const z = aptZone(x, y); return new THREE.Vector3((x - 640) * APT_S, aptElevAt(x, y) + (h || 0), (z.ly - 300) * APT_S); }
  function rpos(px, py, h) { return new THREE.Vector3((px - 1300) * RW_S, h || 0, (py - 400) * RW_S); }
  const rwX = px => (px - 1300) * RW_S, rwZ = py => (py - 400) * RW_S;
  function ipos(px, py, h) { return new THREE.Vector3((px - 600) * IND_S, h || 0, (py - 400) * IND_S); }

  // ---------- 材质缓存 ----------
  const colors = {
    amber: 0xdfb573, cream: 0xe9dcc3, teal: 0x7fd0c0, red: 0xb63b45, blood: 0x5a1f25,
    wood: 0x4b3526, woodDark: 0x2b1d15, woodLight: 0x8b6a45, metal: 0x515d66, dark: 0x14171d,
    wallGrey: 0x4b5058, wallWarm: 0x59483f, concrete: 0x5e6261, concreteDark: 0x2d3238,
    white: 0xd9d8ce, paper: 0xd8c9aa, black: 0x090a0e, glass: 0x6d98a6, candle: 0xefc272
  };
  const matCache = {};
  function lam(color, opts) {
    const key = 'L|' + color + '|' + (opts ? JSON.stringify(opts) : '');
    if (!matCache[key]) matCache[key] = new THREE.MeshLambertMaterial(Object.assign({ color }, opts || {}));
    return matCache[key];
  }
  function bas(color, opts) {
    const key = 'B|' + color + '|' + (opts ? JSON.stringify(opts) : '');
    if (!matCache[key]) matCache[key] = new THREE.MeshBasicMaterial(Object.assign({ color }, opts || {}));
    return matCache[key];
  }
  function phong(color, opts) {
    return new THREE.MeshPhongMaterial(Object.assign({ color, shininess: 80, specular: 0x9fb9c9 }, opts || {}));
  }
  function lamTrans(color, opacity, opts) {
    return new THREE.MeshLambertMaterial(Object.assign({ color, transparent: true, opacity: opacity === undefined ? 0.6 : opacity, depthWrite: false }, opts || {}));
  }

  // ---------- 几何缓存 ----------
  const geoCache = {};
  function boxGeo(w, h, d) { const k = 'b|' + w.toFixed(3) + '|' + h.toFixed(3) + '|' + d.toFixed(3); if (!geoCache[k]) geoCache[k] = new THREE.BoxGeometry(w, h, d); return geoCache[k]; }
  function cylGeo(rt, rb, h, seg) { const k = 'c|' + rt + '|' + rb + '|' + h + '|' + (seg || 10); if (!geoCache[k]) geoCache[k] = new THREE.CylinderGeometry(rt, rb, h, seg || 10); return geoCache[k]; }
  function sphGeo(r, ws, hs) { const k = 's|' + r + '|' + (ws || 10) + '|' + (hs || 8); if (!geoCache[k]) geoCache[k] = new THREE.SphereGeometry(r, ws || 10, hs || 8); return geoCache[k]; }

  // 在 group 中添加 box：center(x,y,z) 为盒体中心
  function box(group, w, h, d, material, x, y, z, ry) {
    const m = new THREE.Mesh(boxGeo(w, h, d), material); m.position.set(x, y, z); if (ry) m.rotation.y = ry; group.add(m); return m;
  }
  function cyl(group, rt, rb, h, material, x, y, z, seg) {
    const m = new THREE.Mesh(cylGeo(rt, rb, h, seg), material); m.position.set(x, y, z); group.add(m); return m;
  }
  function sph(group, r, material, x, y, z, sx, sy, sz) {
    const m = new THREE.Mesh(sphGeo(r), material); m.position.set(x, y, z); if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); group.add(m); return m;
  }
  function plane(group, w, h, material, x, y, z, ry, rx) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); m.position.set(x, y, z); if (ry) m.rotation.y = ry; if (rx !== undefined) m.rotation.x = rx; group.add(m); return m;
  }
  function floorPlane(group, w, d, material, x, y, z, ry) {
    const geo = new THREE.PlaneGeometry(w, d);
    if (material.surface) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * material.rx, uv.getY(i) * material.ry);
    }
    const m = new THREE.Mesh(geo, material.surface || material); m.rotation.x = -Math.PI / 2; if (ry) m.rotation.z = ry; m.position.set(x, y, z); group.add(m); return m;
  }

  // ---------- 程序化 Canvas 贴图 ----------
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); draw(c, w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function mulberry(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const floorDrawers = {
    wood(c, w, h) { c.fillStyle = '#4b3627'; c.fillRect(0, 0, w, h); const r = mulberry(11); for (let i = 0; i < 5; i++) { c.fillStyle = `rgba(${30 + Math.floor(r() * 24)},${20 + Math.floor(r() * 16)},${14 + Math.floor(r() * 10)},.9)`; c.fillRect(0, i * h / 5 + 2, w, 2); } for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(20,12,8,.22)'; c.fillRect(0, r() * h, w, 1 + r() * 2); } for (let i = 0; i < 9; i++) { c.strokeStyle = 'rgba(15,10,8,.4)'; c.beginPath(); const x = r() * w, y = r() * h; c.moveTo(x, y); c.lineTo(x + 20 + r() * 60, y + (r() - .5) * 9); c.stroke(); } },
    woodDark(c, w, h) { c.fillStyle = '#2d221c'; c.fillRect(0, 0, w, h); const r = mulberry(21); for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(10,7,6,.55)'; c.fillRect(0, i * h / 5, w, 2); } for (let i = 0; i < 22; i++) { c.fillStyle = 'rgba(85,62,45,.12)'; c.fillRect(r() * w, r() * h, 20 + r() * 40, 2); } },
    tile(c, w, h) { c.fillStyle = '#3b4448'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(10,16,18,.6)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); } const r = mulberry(31); for (let i = 0; i < 8; i++) { c.fillStyle = 'rgba(18,28,30,.22)'; c.fillRect(Math.floor(r() * 4) * w / 4 + 3, Math.floor(r() * 4) * h / 4 + 3, w / 4 - 6, h / 4 - 6); } },
    tileDirty(c, w, h) { floorDrawers.tile(c, w, h); const r = mulberry(41); for (let i = 0; i < 13; i++) { c.fillStyle = `rgba(40,24,22,${0.12 + r() * .2})`; c.beginPath(); c.ellipse(r() * w, r() * h, 5 + r() * 24, 3 + r() * 12, r() * 3, 0, Math.PI * 2); c.fill(); } },
    stone(c, w, h) { c.fillStyle = '#333b40'; c.fillRect(0, 0, w, h); const r = mulberry(51); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `rgba(${55 + Math.floor(r() * 20)},${62 + Math.floor(r() * 20)},${66 + Math.floor(r() * 20)},.45)`; c.fillRect(i * w / 4 + 2, j * h / 4 + 2, w / 4 - 4, h / 4 - 4); } c.strokeStyle = 'rgba(8,12,15,.55)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); } },
    concrete(c, w, h) { c.fillStyle = '#4a4d4e'; c.fillRect(0, 0, w, h); const r = mulberry(61); for (let i = 0; i < 80; i++) { c.fillStyle = `rgba(${r() > .5 ? '255,255,255' : '0,0,0'},${r() * .07})`; c.fillRect(r() * w, r() * h, 2 + r() * 12, 2 + r() * 6); } for (let i = 0; i < 4; i++) { c.strokeStyle = 'rgba(10,10,12,.3)'; c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w, r() * h); c.stroke(); } },
    carpetRed(c, w, h) { c.fillStyle = '#4d1d26'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(125,62,68,.35)'; c.lineWidth = 4; c.strokeRect(8, 8, w - 16, h - 16); c.strokeStyle = 'rgba(25,10,14,.5)'; c.lineWidth = 1; c.strokeRect(16, 16, w - 32, h - 32); const r = mulberry(71); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(r() * w, r() * h, 2, 2); } },
    pinkCarpet(c, w, h) { c.fillStyle = '#5b3848'; c.fillRect(0, 0, w, h); const r = mulberry(81); for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(226,160,190,.10)'; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 3, 0, Math.PI * 2); c.fill(); } },
    asphalt(c, w, h) { c.fillStyle = '#1d242d'; c.fillRect(0, 0, w, h); const r = mulberry(91); for (let i = 0; i < 240; i++) { c.fillStyle = r() > .5 ? 'rgba(155,175,190,.07)' : 'rgba(0,0,0,.22)'; c.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(r() * w, r() * h); c.lineTo(r() * w + 30 + r() * 50, r() * h + (r() - .5) * 30); c.stroke(); } },
    sidewalk(c, w, h) { c.fillStyle = '#343d46'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(9,14,18,.55)'; c.lineWidth = 2; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); } const r = mulberry(101); for (let i = 0; i < 18; i++) { c.fillStyle = 'rgba(10,14,18,.18)'; c.fillRect(r() * w, r() * h, 4 + r() * 22, 4 + r() * 18); } },
    wallRedCarpet(c, w, h) { c.fillStyle = '#3c1a23'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(110,42,56,.3)'; c.lineWidth = 3; c.strokeRect(15, 15, w - 30, h - 30); },
    checker(c, w, h) { const n = 8, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? '#333a41' : '#222a30'; c.fillRect(i * s, j * s, s, s); } }
  };
  // 纹理按材质共享；重复次数写在几何 UV 上，避免不同尺寸重复上传纹理。
  function grain(c, seed, strength) {
    const r = mulberry(seed), img = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const delta = (r() + r() - 1) * strength;
      for (let k = 0; k < 3; k++) img.data[i + k] += delta;
    }
    c.putImageData(img, 0, 0);
  }
  function relief(map, bumpScale, specular = 0x090909) {
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = Math.min(8, engine.renderer.capabilities.getMaxAnisotropy());
    return new THREE.MeshPhongMaterial({ map, bumpMap: map, bumpScale, specular, shininess: 22 });
  }
  const surfaceGeo = new Map();
  function clad(mesh, span, rise, offset = 0) {
    const { width, height, depth } = mesh.geometry.parameters;
    const key = [width, height, depth, span, rise, offset].join('|');
    if (!surfaceGeo.has(key)) {
      const geo = mesh.geometry.clone(), { uv, normal } = geo.attributes;
      for (let i = 0; i < uv.count; i++) {
        const side = Math.abs(normal.getX(i)), cap = Math.abs(normal.getY(i));
        uv.setXY(i, uv.getX(i) * (side ? depth : width) / span,
          (uv.getY(i) * (cap ? depth : height) + offset) / rise);
      }
      surfaceGeo.set(key, geo);
    }
    mesh.geometry = surfaceGeo.get(key);
  }
  // 每栋或每层的实色线脚合批，保留楼层显隐和动态物体的独立性。
  function moldings(parent) {
    const parts = [];
    function add(w, h, d, color, x, y, z) { parts.push({ w, h, d, color, x, y, z }); }
    add.finish = () => {
      const mesh = new THREE.InstancedMesh(boxGeo(1, 1, 1), lam(0xffffff), parts.length);
      parts.forEach(({ w, h, d, color, x, y, z }, i) => {
        mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, d).setPosition(x, y, z));
        mesh.setColorAt(i, new THREE.Color(color));
      });
      parent.add(mesh);
    };
    return add;
  }
  const floorSurfaces = new Map();
  function floorMat(kind, wMeters, dMeters, scale = 1.8) {
    if (!floorSurfaces.has(kind)) {
      const tex = canvasTex(512, 512, c => {
        c.scale(2, 2);
        (floorDrawers[kind] || floorDrawers.concrete)(c, 256, 256);
        const r = mulberry(862);
        if (kind.startsWith('wood')) {
          for (let j = 0; j < 5; j++) {
            const y = j * 51.2;
            c.fillStyle = '#100905aa'; c.fillRect(20 + r() * 216, y, 1, 51);
            c.fillStyle = '#ebbe8026'; c.fillRect(0, y + 4, 256, 1);
            for (let i = 0; i < 68; i++) {
              const x = r() * 256, v = y + r() * 51;
              c.strokeStyle = i % 2 ? '#eabb7c1a' : '#140b0744'; c.lineWidth = .5;
              c.beginPath(); c.moveTo(x, v); c.quadraticCurveTo(x + 28, v + r() * 5, x + 65, v); c.stroke();
            }
          }
        }
        grain(c, 163, kind === 'asphalt' ? 26 : 14);
      });
      floorSurfaces.set(kind, relief(tex, .035, /tile|stone|wood/.test(kind) ? 0x191919 : 0x060606));
    }
    const material = floorSurfaces.get(kind);
    // 保留调用方指定的铺装尺寸，不改共享材质。
    return { surface: material, rx: wMeters / scale, ry: dMeters / scale };
  }

  // ---------- 文字招牌 / 海报 ----------
  // lines: [{ text, size(px), color, font:'serif'|'sans', weight }]
  const signCache = {};
  function signTexture(options) {
    const key = JSON.stringify(options);
    if (signCache[key]) return signCache[key];
    const w = options.w || 512, h = options.h || 128, bg = options.bg || 'rgba(8,12,18,.94)';
    const t = canvasTex(w, h, (c) => {
      c.clearRect(0, 0, w, h);
      if (options.shape === 'round') { c.save(); c.beginPath(); c.ellipse(w / 2, h / 2, w * .46, h * .46, 0, 0, Math.PI * 2); c.fillStyle = bg; c.fill(); c.strokeStyle = options.border || '#dfb573'; c.lineWidth = Math.max(3, w * .025); c.stroke(); c.restore(); }
      else { const r = Math.min(w, h) * .04; c.fillStyle = bg; c.beginPath(); c.roundRect ? c.roundRect(2, 2, w - 4, h - 4, r) : c.rect(2, 2, w - 4, h - 4); c.fill(); if (options.border !== false) { c.strokeStyle = options.border || 'rgba(223,181,115,.7)'; c.lineWidth = options.borderW || Math.max(2, h * .02); c.stroke(); } }
      const lines = options.lines || [{ text: options.text || '', size: h * .46, color: options.color || '#e8d3ad' }];
      const total = lines.reduce((a, l) => a + (l.size || h * .32), 0);
      let y = (h - total) / 2;
      lines.forEach((l) => {
        const size = l.size || h * .32; const font = l.font === 'sans' ? '600 ' : (l.weight || '') + ' '; const family = l.font === 'sans' ? '"Microsoft YaHei","PingFang SC",sans-serif' : '"KaiTi","STKaiti","SimSun",serif';
        c.font = font + size + 'px ' + family; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (l.glow) { c.shadowColor = l.color || '#fff'; c.shadowBlur = size * .35; } else c.shadowBlur = 0;
        c.fillStyle = l.color || '#f0dfc1'; c.fillText(l.text, w / 2 + (l.x || 0), y + size * .54 + (l.dy || 0));
        y += size;
      });
    });
    signCache[key] = t; return t;
  }
  function signMesh(options) {
    const t = signTexture(options); const w = options.mw || 2, h = options.mh || w * (options.h || 128) / (options.w || 512);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
    return m;
  }
  // 发光 Sprite
  let glowTex = null;
  function glowSprite(color, size, opacity) {
    if (!glowTex) glowTex = canvasTex(128, 128, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.72)'); g.addColorStop(0.55, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: opacity === undefined ? 0.6 : opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.set(size, size, 1); return sp;
  }
  function makeMarker(color) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), new THREE.MeshBasicMaterial({ color: color || 0xe6bf7c, toneMapped: false }));
    g.add(m); const sp = glowSprite(color || 0xe6bf7c, 0.7, 0.5); g.add(sp); g.userData.core = m; g.userData.glow = sp; return g;
  }

  // ---------- 低多边形人物 ----------
  // 人物面向 +Z（南）：眼睛、面部细节在 z 正侧
  const personCache = {};
  function makePerson(type) {
    // 每次重新构建，保持 userData 中眼睛/鱼缸/餐刀等实际 Object3D 引用可用（仅十几个角色，开销很小）
    const g = new THREE.Group(); const skin = 0xd8bda0; const info = {};
    function P(rt, rb, h, mat, x, y, z, seg) { return cyl(g, rt, rb, h, mat, x, y, z, seg || 8); }
    function S(r, mat, x, y, z, sx, sy, sz) { return sph(g, r, mat, x, y, z, sx, sy, sz); }
    function B(w, h, d, mat, x, y, z, ry, rx, rz) { const m = box(g, w, h, d, mat, x, y, z, ry); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; return m; }
    function base(typeOpt) {
      const o = typeOpt; const ht = o.height || 1.72; const sc = ht / 1.72;
      P(.085, .075, .82, lam(o.pants), -.12, .41, 0, 8); P(.085, .075, .82, lam(o.pants), .12, .41, 0, 8);
      B(.17, .1, .32, lam(o.shoes || 0x111418), -.12, .05, .05); B(.17, .1, .32, lam(o.shoes || 0x111418), .12, .05, .05);
      P(.235 * (o.female ? .82 : 1), .2 * (o.female ? .9 : 1), .68, lam(o.coat), 0, 1.16, 0, 10);
      P(.06, .055, .62, lam(o.coat), -.285, 1.18, 0, 7).rotation.z = -.12; P(.06, .055, .62, lam(o.coat), .285, 1.18, 0, 7).rotation.z = .12;
      S(.058, lam(skin), -.325, .87, .02); S(.058, lam(skin), .325, .87, .02);
      if (o.shirt) B(.2, .5, .05, lam(o.shirt), 0, 1.2, .195);
      P(.06, .07, .12, lam(skin), 0, 1.52, 0, 8);
      S(.14, lam(o.skin || skin), 0, 1.7, 0, 1, 1.08, .95);
      // 头发
      S(.145, lam(o.hair || 0x171b22), 0, 1.74, -.025, 1.02, .9, 1.03);
      if (o.bun) S(.075, lam(o.hair), 0, 1.82, -.13);
      if (o.ponytail) { P(.055, .035, .32, lam(o.hair), 0, 1.58, -.16, 6); S(.055, lam(o.hair), 0, 1.42, -.2); }
      if (o.longHair) { B(.28, .55, .13, lam(o.hair), 0, 1.48, -.11); B(.19, .25, .09, lam(o.hair), -.13, 1.64, .02); B(.19, .25, .09, lam(o.hair), .13, 1.64, .02); }
      if (o.cap) { P(.165, .17, .11, lam(o.cap), 0, 1.81, 0, 12); B(.25, .03, .17, lam(o.cap), 0, 1.765, .16); }
      // 眼睛（可替换）
      if (o.eyes !== false) { S(.023, bas(o.eyeColor || 0x161417), -.052, 1.72, .124, 1, 1.08, .6); S(.023, bas(o.eyeColor || 0x161417), .052, 1.72, .124, 1, 1.08, .6); B(.06, .012, .015, lam(o.brow || 0x3a2a23), -.052, 1.765, .128); B(.06, .012, .015, lam(o.brow || 0x3a2a23), .052, 1.765, .128); }
      // 嘴
      if (o.smile) { B(.075, .018, .02, lam(0x8a4540), 0, 1.625, .127); B(.035, .018, .02, lam(0x8a4540), -.046, 1.635, .123); B(.035, .018, .02, lam(0x8a4540), .046, 1.635, .123); }
      else if (o.lips) { B(.06, .034, .025, bas(o.lips), 0, 1.625, .123); }
      else B(.05, .013, .018, lam(0x7d5048), 0, 1.627, .125);
      if (o.apron) B(.25, .4, .035, lam(o.apron), 0, 1.08, .218);
      if (o.scale) g.scale.setScalar(o.scale);
      return sc;
    }
    let refs = {};
    switch (type) {
      case 'lixue': {
        base({ height: 1.7, coat: 0x242e3a, pants: 0x1a222d, shoes: 0x111418, female: true, shirt: 0x6aa6b8, hair: 0x11141c, ponytail: true, brow: 0x221a1a, lips: 0x8e474d });
        // 皮夹克拉链与肩线、警徽
        B(.06, .56, .02, bas(0x6d7d8d), 0, 1.2, .208); S(.032, bas(0xc8aa69), -.13, 1.42, .19, 1, 1, .35);
        // 腰间装备
        B(.09, .11, .1, lam(0x14191e), .24, .96, .1); B(.09, .11, .1, lam(0x14191e), -.24, .96, .1);
        break;
      }
      case 'huangying': {
        base({ height: 1.8, coat: 0xe1e1d7, pants: 0xd0d0c6, shoes: 0x3b302a, shirt: 0x71a9c0, hair: 0x171a20, smile: true, brow: 0x322b25 });
        B(.075, .5, .025, bas(0x9ec7d8), 0, 1.22, .21, 0, 0, 0); // 领带
        // 胸前口袋巾
        B(.085, .035, .02, bas(0x7fbfd0), .15, 1.38, .205);
        break;
      }
      case 'jiangyi': {
        base({ height: 1.69, coat: 0x514335, pants: 0x2a2d33, shoes: 0x1b1512, shirt: 0x2e2a2b, hair: 0x343131, cap: 0x2e2c2f, brow: 0x2c2421 });
        // 马甲口袋与卷起的剧本
        B(.27, .3, .025, lam(0x433528), 0, 1.15, .215);
        P(.026, .026, .34, bas(0xd0bf9f), .3, .84, .16, 6).rotation.z = -.5;
        S(.03, bas(0xc8b898), .385, .97, .16);
        // 胡茬
        S(.125, lam(0x766457), 0, 1.64, .025, .96, .55, .86);
        break;
      }
      case 'wei': {
        base({ height: 1.64, coat: 0x5a5a58, pants: 0x31353a, shoes: 0x181513, shirt: 0x77746c, hair: 0xaaa59c, cap: 0x6e6b64, brow: 0x7e7971, skin: 0xcbb29b });
        // 手里拿着相框
        B(.24, .18, .03, lam(0xccb48c), .04, 1.04, .28); B(.18, .12, .035, lam(0x8a8780), .04, 1.04, .285);
        // 佝偻
        g.position.y = 0; g.rotation.x = 0.035;
        break;
      }
      case 'changshou': {
        base({ height: 1.72, coat: 0x374645, pants: 0x232a31, shoes: 0x161412, shirt: 0x6a6656, hair: 0xa9a8a0, brow: 0x51463f });
        // 花白鬓角与疲惫眼袋
        S(.035, lam(0xb9b6aa), -.11, 1.73, .06, 1, 1.2, 1); S(.035, lam(0xb9b6aa), .11, 1.73, .06, 1, 1.2, 1);
        S(.029, lam(0x7f6c62), -.05, 1.69, .118, 1, .5, .4); S(.029, lam(0x7f6c62), .05, 1.69, .118, 1, .5, .4);
        break;
      }
      case 'meng': {
        base({ height: 1.55, coat: 0x443343, pants: 0x2f2834, shoes: 0x1f1919, female: true, hair: 0xbfc0ba, bun: true, apron: 0x7c6f63, brow: 0x6e625a, smile: true, lips: 0x91575a, scale: 1 });
        // 围裙系带、老花镜挂绳、更慈祥的眉眼
        B(.3, .035, .02, lam(0x6f6358), 0, 1.04, .225);
        S(.032, lam(0xcdbba6), -.05, 1.68, .125, 1.2, .55, .35); S(.032, lam(0xcdbba6), .05, 1.68, .125, 1.2, .55, .35);
        // 花白发丝高光
        S(.09, lam(0xd8d8d0), -.07, 1.8, .02, .7, .45, .8); S(.09, lam(0xd8d8d0), .07, 1.8, .02, .7, .45, .8);
        break;
      }
      case 'chenchen': {
        base({ height: 1.03, coat: 0x7198ae, pants: 0x3e586d, shoes: 0x222729, hair: 0x1c2128, female: false, smile: true, brow: 0x2c2827, shirt: 0xd4bea0, eyes: true });
        // 睡衣条纹
        B(.47, .025, .02, bas(0xcddbe1), 0, 1.12, .21); B(.47, .025, .02, bas(0xcddbe1), 0, 1.0, .195); B(.47, .025, .02, bas(0xcddbe1), 0, .88, .18);
        // 手里的纸鹤
        B(.15, .08, .02, lam(0xe7dcc4), .24, .9, .24, .5, .4, .25); B(.16, .02, .02, lam(0xd4c7ab), .24, .95, .24, .2, .2, -.3);
        break;
      }
      case 'xuqin': {
        base({ height: 1.7, coat: 0x9c253b, pants: 0x6c1928, shoes: 0x250a10, female: true, hair: 0x0e0b12, longHair: true, eyes: false, lips: 0xc51f2e, brow: 0x22131a, shirt: 0x7e1e30 });
        // 红裙下摆（长衣）
        P(.29, .4, .85, lam(0x8f2034), 0, .55, 0, 12);
        // 苍白皮肤与红眼
        S(.033, bas(0xff3948), -.052, 1.72, .128, 1.3, .85, .5); S(.033, bas(0xff3948), .052, 1.72, .128, 1.3, .85, .5);
        S(.013, bas(0xffe7d9), -.052, 1.715, .16, 1, 1, .4); S(.013, bas(0xffe7d9), .052, 1.715, .16, 1, 1, .4);
        // 苍白手臂（裸袖）
        P(.048, .042, .58, lam(0xe0c7bd), -.3, 1.15, .03, 7).rotation.z = -.14; P(.048, .042, .58, lam(0xe0c7bd), .3, 1.15, .03, 7).rotation.z = .14;
        // 右手餐刀
        const kg = new THREE.Group(); kg.position.set(.34, .84, .18); kg.rotation.set(-0.2, 0, -0.18);
        box(kg, .04, .13, .03, lam(0x2d1917), 0, 0, 0); const blade = box(kg, .07, .42, .015, bas(0xc9d3d2), .01, .25, 0); blade.material = new THREE.MeshLambertMaterial({ color: 0xbfc9c7, emissive: 0x2b3334 });
        box(kg, .04, .14, .016, bas(0x8f2229), .01, .32, .008); g.add(kg); info.knife = kg;
        // 血红微光
        const sp = glowSprite(0xff4f5e, .7, .35); sp.position.set(0, 1.7, .1); g.add(sp); info.aura = sp;
        break;
      }
      case 'yingyue': {
        base({ height: 1.02, coat: 0xa9354a, pants: 0x7e2739, shoes: 0x201215, female: true, hair: 0x16131c, longHair: true, eyes: false, brow: 0x2d2026, scale: 1 });
        // 裙摆
        P(.25, .34, .55, lam(0x9e3044), 0, .48, 0, 10);
        // 空洞黑眼（默认）
        const eyeD = new THREE.Group(); eyeD.position.set(0, 1.045, .128);
        const e1 = sph(eyeD, .038, bas(0x050509), -.052, 0, 0, 1, 1.25, .35); const e2 = sph(eyeD, .038, bas(0x050509), .052, 0, 0, 1, 1.25, .35); g.add(eyeD); info.darkEyes = eyeD;
        // 安静闭眼
        const eyeC = new THREE.Group(); eyeC.position.set(0, 1.045, .132);
        box(eyeC, .085, .012, .01, lam(0x3d2a32), -.052, 0, 0); box(eyeC, .085, .012, .01, lam(0x3d2a32), .052, 0, 0); g.add(eyeC); info.calmEyes = eyeC; eyeC.visible = false;
        info.calmMouth = box(g, .055, .014, .015, lam(0x8b4a55), 0, .965, .132); info.calmMouth.visible = false;
        // 布偶兔
        const bun = new THREE.Group(); bun.position.set(-.28, .82, .16); sph(bun, .085, lam(0xc5a3ab), 0, 0, 0, .9, 1, .8); sph(bun, .025, lam(0xc5a3ab), -.04, .1, 0, 1, 3, 1); sph(bun, .025, lam(0xc5a3ab), .04, .1, 0, 1, 3, 1); sph(bun, .016, bas(0x232025), -.032, .01, .072); sph(bun, .016, bas(0x232025), .032, .01, .072); g.add(bun); info.bunny = bun;
        // 金鱼缸
        const bowl = new THREE.Group(); bowl.position.set(.27, .88, .2);
        sph(bowl, .13, new THREE.MeshPhongMaterial({ color: 0x9fdbe6, transparent: true, opacity: .26, shininess: 120, depthWrite: false }), 0, 0, 0, 1, .9, 1);
        const glassRing = new THREE.Mesh(new THREE.TorusGeometry(.115, .013, 6, 18), lam(0xd4d8d0)); glassRing.rotation.x = Math.PI / 2; glassRing.position.y = .09; bowl.add(glassRing);
        const baseBowl = new THREE.Mesh(new THREE.CylinderGeometry(.14, .12, .05, 14), lam(0x31363a)); baseBowl.position.y = -.125; bowl.add(baseBowl);
        const f1 = sph(bowl, .032, bas(0xf0a55b), -.04, .015, 0, 1.3, .7, .75); const f2 = sph(bowl, .028, bas(0xe8b36a), .035, .03, .02, 1.3, .7, .75);
        bowl.visible = false; g.add(bowl); info.bowl = bowl; info.fish = [f1, f2];
        const sp = glowSprite(0xf0b6cc, .65, .25); sp.position.set(0, .8, .1); g.add(sp); info.aura = sp; sp.visible = false;
        break;
      }
      case 'ku': {
        // 1034 的矮小黑影——手臂已经被撕掉，仍在缓慢再生
        const mat = lam(0x05050a, { transparent: true, opacity: .93 });
        S(.24, mat, 0, .62, 0, .9, 1.25, .7); S(.2, mat, 0, 1.13, 0, 1, 1.05, .9); S(.08, mat, -.23, .78, 0, 1, 1.4, .6); S(.08, mat, .23, .78, 0, 1, 1.4, .6);
        const eye1 = sph(g, .04, bas(0xf2f2ea), -.075, 1.17, .168, 1.25, .9, .5); const eye2 = sph(g, .04, bas(0xf2f2ea), .075, 1.17, .168, 1.25, .9, .5);
        sph(g, .017, bas(0x040406), -.075, 1.17, .2, 1, 1.1, .4); sph(g, .017, bas(0x040406), .075, 1.17, .2, 1, 1.1, .4);
        info.eyes = [eye1, eye2]; const sp = glowSprite(0xa9c1ce, .55, .18); sp.position.set(0, 1.15, .15); g.add(sp); info.aura = sp;
        g.scale.setScalar(.9); break;
      }
      case 'puppet': {
        const wood = lam(0x6a5140), woodD = lam(0x4b3729), dark = lam(0x25150e);
        // 高大木腿与球形关节
        P(.11, .095, .86, wood, -.18, .45, 0, 8); P(.11, .095, .86, wood, .18, .45, 0, 8);
        S(.135, woodD, -.18, .9, 0); S(.135, woodD, .18, .9, 0); S(.14, dark, -.18, .02, .04); S(.14, dark, .18, .02, .04);
        B(.72, .85, .42, wood, 0, 1.36, 0); B(.5, .46, .05, dark, 0, 1.38, .218);
        // 胸腔里的几颗心脏
        [[-.12, 1.5], [.11, 1.47], [0, 1.33], [-.04, 1.2]].forEach((p, i) => { S(.078, lam(i % 2 ? 0x8a2e4a : 0x702640), p[0], p[1], .27, 1, 1.15, .5); });
        // 长臂
        const armL = new THREE.Group(); armL.position.set(-.42, 1.68, 0); P(.085, .075, .66, wood, 0, -.33, 0, 8); S(.1, woodD, 0, -.68, 0); P(.08, .07, .56, wood, 0, -.99, 0, 8); S(.085, woodD, 0, -1.28, 0); g.add(armL);
        const armR = armL.clone(); armR.position.x = .42; armR.rotation.z = .08; armL.rotation.z = -.08; g.add(armR); info.arms = [armL, armR];
        S(.24, wood, 0, 1.95, 0, .95, 1.08, .9);
        // 彩绘面具
        const maskTex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#d8cdb4'; c.beginPath(); c.ellipse(w / 2, h / 2, 50, 57, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#a33b43'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 46); c.lineTo(48, 38); c.lineTo(54, 55); c.stroke(); c.beginPath(); c.moveTo(98, 46); c.lineTo(80, 38); c.lineTo(74, 55); c.stroke(); c.fillStyle = '#21151c'; c.beginPath(); c.ellipse(45, 55, 8, 5, .2, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(83, 55, 8, 5, -.2, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#8d3342'; c.lineWidth = 4; c.beginPath(); c.arc(64, 76, 13, .1 * Math.PI, .9 * Math.PI); c.stroke(); c.strokeStyle = '#7a9b9b'; c.lineWidth = 2; c.beginPath(); c.moveTo(24, 90); c.lineTo(42, 78); c.lineTo(36, 102); c.stroke(); });
        const mask = new THREE.Mesh(new THREE.CircleGeometry(.235, 24), new THREE.MeshBasicMaterial({ map: maskTex, transparent: true })); mask.position.set(0, 1.95, .232); mask.scale.set(1, 1.12, 1); g.add(mask);
        S(.06, bas(0x0e0c11), -.08, 2.0, .24, 1.1, .55, .3); S(.06, bas(0x0e0c11), .08, 2.0, .24, 1.1, .55, .3);
        const sp = glowSprite(0x9a72c8, 1.1, .16); sp.position.set(0, 1.45, .3); g.add(sp); info.aura = sp;
        const heartGlow = glowSprite(0xc13b62, .8, .3); heartGlow.position.set(0, 1.36, .32); g.add(heartGlow); info.heartGlow = heartGlow;
        g.scale.setScalar(.98); break;
      }
      case 'faceless': {
        // 无面鬼：和韩非相近的深蓝外套、完全空白的面孔、脸上插着一把尖刀
        base({ height: 1.82, coat: 0x1c2838, pants: 0x0f1723, shoes: 0x07090c, hair: 0x0c1119, eyes: false, brow: 0x111111, scale: 1, skin: 0xd2ccc0 });
        // 细长手臂
        P(.05, .038, .74, lam(0xc9c2b5), -.31, 1.1, .04, 7).rotation.z = -.1; P(.05, .038, .74, lam(0xc9c2b5), .31, 1.1, .04, 7).rotation.z = .1;
        S(.045, lam(0xbbb4a7), -.34, .72, .05); S(.045, lam(0xbbb4a7), .34, .72, .05);
        // 拉长的苍白手指
        for (let i = -2; i <= 2; i++) { P(.009, .006, .15, lam(0xb8b1a4), -.34 + i * .015, .63, .05, 5).rotation.x = .2; P(.009, .006, .15, lam(0xb8b1a4), .34 + i * .015, .63, .05, 5).rotation.x = .2; }
        // 脸上的刀（从面门斜穿而出）
        const knife = new THREE.Group(); knife.position.set(0, 1.7, .135); knife.rotation.z = -.55;
        box(knife, .045, .25, .035, lam(0x2d1b19), 0, -.15, 0); const bl = box(knife, .085, .46, .022, lam(0xc6cfcc), .0, .15, .03); bl.rotation.x = .05; box(knife, .045, .16, .03, bas(0x7e1c26), 0, .18, .045); g.add(knife);
        // 暗影触须
        for (let i = 0; i < 6; i++) { const tb = P(.018, .006, .7 + i * .08, lam(0x05070b), -.28 + i * .11, .12, -.25, 5); tb.rotation.x = -.35 + i * .06; tb.rotation.z = -.25 + i * .1; }
        info.aura = glowSprite(0xff5b50, 1.5, .12); info.aura.position.set(0, 1.45, .2); g.add(info.aura);
        break;
      }
      // ---------- 玩家初始内置模型（按 4 套参考形象的配色/轮廓用 makePerson 生成的低模；混元3D GLB 就绪后自动替换） ----------
      case 'player_nv1': {
        if (window.GameEarthAvatars) {
          const eg = window.GameEarthAvatars.buildNv1(); eg.userData = Object.assign(eg.userData || {}, info); eg.userData.type = type; return eg;
        }
        base({ height: 1.64, coat: 0xeef1f6, pants: 0xf3f4f7, shoes: 0xf6f2ea, shirt: 0xc6dff2, hair: 0x7f4d34, bun: true, female: true, brow: 0x5a3526, lips: 0xba6a72, smile: true });
        P(.175, .34, .42, lam(0xe9eef6), 0, .92, 0, 12); B(.2, .03, .3, lam(0x9fc3ea), 0, .73, .02);
        S(.055, lam(0x5e8fd6), .11, 1.82, .05, 1.25, .7, 1); S(.03, lam(0x5e8fd6), .03, 1.8, .1);
        B(.055, .34, .085, lam(0x7a3f24), .21, 1.08, .2, .55, .2, 0);
        break;
      }
      case 'player_nv2': {
        base({ height: 1.66, coat: 0xcde7d5, pants: 0xf0dccb, shoes: 0xe8cfb8, shirt: 0xe8f4ec, hair: 0xbccb9b, longHair: true, female: true, eyeColor: 0x4f7a5e, brow: 0x8b9a6b, lips: 0xbd7a7a, smile: true });
        P(.18, .365, .46, lam(0xbfe2cf), 0, .93, 0, 12); B(.22, .035, .31, lam(0x9ccbb4), 0, .75, .03);
        S(.06, lam(0x8cc7a3), .07, 1.86, .1, 1.5, .6, 1);
        B(.04, .5, .04, lam(0x77b89a), .25, 1.24, .16, 0, 0, .22);
        break;
      }
      case 'player_nan1': {
        if (window.GameEarthAvatars) {
          const eg = window.GameEarthAvatars.buildNan1(); eg.userData = Object.assign(eg.userData || {}, info); eg.userData.type = type; return eg;
        }
        base({ height: 1.8, coat: 0x55467e, pants: 0x2c2740, shoes: 0x16131c, shirt: 0x241f35, hair: 0x27223b, longHair: true, eyeColor: 0x9a7fd0, brow: 0x211b30 });
        P(.215, .3, .78, lam(0x4e4074), 0, .83, 0, 10);
        B(.26, .075, .03, lam(0x7a6aa6), 0, 1.04, .2);
        B(.05, .5, .02, lam(0x9786c4), 0, 1.25, .205);
        break;
      }
      case 'player_nan2': {
        base({ height: 1.78, coat: 0xe9e7e1, pants: 0x1c1d23, shoes: 0x111216, shirt: 0x8f2330, hair: 0x9aa2ab, ponytail: true, brow: 0x7d828a });
        B(.07, .52, .025, bas(0xcda65c), 0, 1.22, .205);
        S(.075, lam(0xcda65c), .26, 1.46, 0, 1.1, .72, 1.05);
        B(.11, .035, .36, lam(0x8f2330), 0, 1.5, .04);
        S(.03, bas(0xcda65c), .02, 1.06, .22);
        break;
      }
      default: base({ coat: 0x3c4654, pants: 0x222931, hair: 0x161a20, smile: true });
    }
    g.userData = Object.assign(g.userData || {}, info);
    g.userData.type = type;
    return g;
  }

  // 让 makePerson 的 clone 保持内部引用（眼睛、鱼缸等按名字/子对象找回）
  function findByName(group, name) { return group.getObjectByName(name); }

  // ============================================================
  // 玩家手持物与攻击手臂：所有形象共用；武器/道具真实握在手上
  // ============================================================
  function makeHeldItemMesh(id) {
    const g = new THREE.Group(); const wood = lam(0x6d4c30), steel = lam(0x9aa7a9), dark = lam(0x20262b), red = lam(0x8f2d34), brass = lam(0xc49a5e);
    if (!id || id === 'bare') return null;
    if (id === 'cudgel') { cyl(g, .045, .06, .86, wood, 0, .46, 0, 8); cyl(g, .062, .062, .12, dark, 0, .86, 0, 8); sph(g, .06, wood, 0, .93, 0); }
    else if (id === 'steel_pipe') { cyl(g, .04, .046, 1.04, steel, 0, .53, 0, 8); cyl(g, .058, .058, .09, lam(0x526065), 0, 1.03, 0, 8); }
    else if (id === 'kitchen_knife') { box(g, .07, .24, .055, wood, 0, .1, 0); box(g, .14, .62, .025, steel, 0, .54, 0); box(g, .16, .05, .06, dark, 0, .24, 0); }
    else if (id === 'crowbar') { cyl(g, .028, .035, 1.02, lam(0x5c6a6c), 0, .52, 0, 7); box(g, .2, .07, .07, lam(0x5c6a6c), .07, 1.04, 0); box(g, .08, .15, .07, lam(0x5c6a6c), .16, .96, 0); }
    else if (id === 'resentment_knife') { box(g, .075, .26, .055, lam(0x3c2420), 0, .11, 0); box(g, .16, .52, .022, lam(0xaab9bc), 0, .47, 0); box(g, .12, .42, .028, bas(0x6e2a33), .01, .42, .02); }
    else if (id === 'bug_blade') { box(g, .08, .24, .06, lam(0x3e3a26), 0, .11, 0); box(g, .17, .5, .035, lam(0x7e8f55), 0, .46, 0); for (let i = 0; i < 5; i++) sph(g, .028, bas(0xa8c75c), .04, .3 + i * .1, .03); }
    else if (id === 'rust_needle') { box(g, .06, .2, .06, lam(0x3a3029), 0, .09, 0); cyl(g, .012, .03, .72, lam(0x9c7a5d), 0, .54, 0, 6); box(g, .2, .035, .05, lam(0x4b3a2b), 0, .22, 0); }
    else if (id === 'child_blade') { box(g, .065, .2, .055, lam(0x3a2d3d), 0, .1, 0); box(g, .13, .44, .024, lam(0xb4b1c4), 0, .42, 0); for (let i = 0; i < 3; i++) box(g, .15, .035, .03, bas(0xd1c4a7), 0, .26 + i * .16, .01); }
    else if (id === 'frost_apron') { box(g, .52, .18, .1, lam(0x7d7064), 0, .02, 0); const cloth = box(g, .44, .72, .09, lam(0xaccfd7), 0, .36, 0, 0, 0, .06); for (let i = 0; i < 6; i++) cyl(g, .01, .03, .22, bas(0xc9eff5), -.14 + i * .055, .22 + (i % 2) * .1, .04, 5).rotation.z = .5; }
    else if (id === 'gluttony_knives') { const a = g; for (let i = -1; i <= 1; i++) { const k = new THREE.Group(); k.position.set(i * .11, 0, 0); k.rotation.z = i * .18; box(k, .06, .2, .045, lam(0x39231e), 0, .1, 0); box(k, .11, .42, .02, lam(0xaab8b8), 0, .41, 0); box(k, .09, .3, .025, bas(0x8f2932), 0, .38, .015); g.add(k); } }
    else if (id === 'eye_doll') { sph(g, .17, lam(0x7a5b62), 0, .28, 0, 1, 1.15, .9); sph(g, .13, lam(0x9a767e), 0, .5, 0, .95, .95, .9); for (const sx of [-.06, .06]) { sph(g, .032, bas(0xf3ebe2), sx, .52, .115); sph(g, .014, bas(0x1b1718), sx, .52, .138); } box(g, .24, .05, .08, lam(0x4b3941), 0, .12, .02); }
    else if (id === 'faceless_shard') { box(g, .08, .24, .06, lam(0x152636), 0, .1, 0); box(g, .15, .56, .022, lam(0xc7d3d8), 0, .49, 0); box(g, .11, .42, .028, bas(0x7c9aa8), .01, .48, .02); }
    else if (id === 'warden_coat') { box(g, .56, 1.0, .16, lam(0x3a3531), 0, .56, 0, 0, 0, .03); box(g, .68, .22, .26, lam(0x413b35), 0, 1.02, 0); for (let i = 0; i < 7; i++) box(g, .03, .09 + (i % 3) * .04, .02, bas(0x7c5f4a), -.2 + i * .065, .55 + (i % 2) * .15, .085); }
    else if (id === 'soul_cleaver') { cyl(g, .055, .065, .38, lam(0x342423), 0, .19, 0, 8); const blade = box(g, .34, 1.05, .055, lam(0x9caeb2), .08, .86, 0); box(g, .38, .14, .08, lam(0x4a3a35), .03, .38, 0); for (let i = 0; i < 4; i++) { const w = cyl(g, .01, .02, .22, bas(0xd5825c, { transparent: true, opacity: .7 }), -.1 + i * .07, .46 + i * .1, .01, 5); w.rotation.z = .8 + i * .4; } const gl = glowSprite(0xff875e, 1.1, .32); gl.position.set(.08, .8, 0); g.add(gl); }
    else if (id === 'candle') { cyl(g, .06, .065, .16, brass, 0, .08, 0, 10); cyl(g, .035, .04, .34, red, 0, .3, 0, 9); sph(g, .05, bas(0xffd57e), 0, .52, 0, .7, 1.2, .7); const gl = glowSprite(0xffaa5a, .9, .55); gl.position.set(0, .52, 0); g.add(gl); }
    else if (id === 'soup' || id === 'special') { sph(g, .17, lam(0xd6cbb8), 0, .1, 0, 1.1, .48, 1); cyl(g, .14, .12, .035, bas(id === 'special' ? 0xd7a14e : 0xb78655), 0, .19, 0, 14); if (id === 'special') { sph(g, .06, lam(0x7d3c2e), 0, .22, 0, 1.2, .55, 1); cyl(g, .045, .045, .02, bas(0xe8dcb9), .02, .23, .08, 9); } }
    else if (id === 'ring') { const tor = new THREE.Mesh(new THREE.TorusGeometry(.075, .022, 7, 16), brass); tor.position.set(0, .16, 0); tor.rotation.x = .9; g.add(tor); sph(g, .036, bas(0x8f3340), 0, .25, .02); }
    else if (id === 'talisman') { const p = box(g, .13, .34, .018, bas(0xe0c16e), 0, .22, 0); p.rotation.z = .1; for (let i = 0; i < 4; i++) box(g, .075, .018, .02, lam(0x7f2e27), 0, .13 + i * .06, .015); const gl = glowSprite(0xffd88b, .7, .28); gl.position.set(0, .25, .04); g.add(gl); }
    else if (id === 'bottle') { cyl(g, .055, .065, .26, lam(0x7ca7ae, { transparent: true, opacity: .6 }), 0, .14, 0, 8); cyl(g, .025, .03, .1, lam(0x5e8087, { transparent: true, opacity: .65 }), 0, .31, 0, 8); }
    else if (id === 'cursed_photo' || id === 'film_script' || id === 'cursed_homework') { box(g, .28, .38, .025, lam(id === 'cursed_photo' ? 0x6b5d51 : id === 'film_script' ? 0xd6c8a9 : 0xbab9a8), 0, .22, 0, 0, 0, .06); for (let i = 0; i < 4; i++) box(g, .2, .014, .03, lam(0x3c342d), 0, .14 + i * .055, .017); }
    else if (id === 'goldfish') { sph(g, .16, new THREE.MeshPhongMaterial({ color: 0x9fdbe6, transparent: true, opacity: .35, shininess: 120 }), 0, .18, 0, 1, .9, 1); cyl(g, .17, .14, .05, dark, 0, .02, 0, 12); sph(g, .035, bas(0xf0a55b), -.04, .16, 0, 1.3, .7, .75); }
    else if (id === 'cursed_homework') { box(g, .26, .36, .03, lam(0xb6b6a6), 0, .22, 0, 0, 0, -.06); }
    else if (id === 'cinema_pass' || id === 'teacher_pass') { box(g, .24, .16, .025, lam(id === 'cinema_pass' ? 0x34586b : 0x806c4d), 0, .14, 0, 0, 0, .08); }
    else { // 通用小道具：书本 / 短棍
      box(g, .14, .32, .05, lam(0x7a5a43), 0, .22, 0, 0, 0, .06);
    }
    g.userData.heldId = id; return g;
  }
  function makeHeldRig(sleeveColor, firstPerson) {
    const group = new THREE.Group();
    const sleeveMat = lam(sleeveColor || 0x2a3342);
    const sleeve = box(group, .155, .15, .46, sleeveMat, 0, -.08, firstPerson ? .25 : -.25);
    const cuff = box(group, .17, .165, .08, lam(0x1a222d), 0, -.075, firstPerson ? .05 : -.05);
    const hand = sph(group, .085, lam(0xd4b597), 0, 0, 0, 1.1, .95, 1.05);
    const fingers = box(group, .13, .06, .12, lam(0xc5a383), 0, -.015, firstPerson ? -.025 : .025);
    const anchor = new THREE.Group(); group.add(anchor);
    const rig = { group, anchor, sleeve, cuff, hand, fingers, currentId: '', firstPerson };
    group.userData.rig = rig; return rig;
  }
  function setRigItem(rig, id) {
    id = id || '';
    if (rig.currentId === id) return;
    rig.currentId = id;
    while (rig.anchor.children.length) rig.anchor.remove(rig.anchor.children[0]);
    const mesh = makeHeldItemMesh(id);
    if (mesh) { mesh.scale.setScalar(rig.firstPerson ? 1 : .95); if (['candle','soup','special','ring','talisman','goldfish','bottle','cursed_photo','film_script','cinema_pass','teacher_pass'].includes(id)) mesh.rotation.z = rig.firstPerson ? -.35 : -.5; rig.anchor.add(mesh); }
  }
  function heldDisplayId(state, runtime) {
    if (runtime && runtime.quickSelected) return runtime.quickSelected; // 快捷栏先拿起、再点使用期间，手里一直显示选中物品
    if (runtime && runtime.heldVisual && runtime.heldVisualUntil > Date.now()) return runtime.heldVisual;
    if (!state) return '';
    const inst = (state.weapons || []).find(w => w.uid === (state.equipped && state.equipped.weapon));
    if (inst && inst.dur > 0 && inst.id !== 'bare') return inst.id;
    return '';
  }
  function poseRig(rig, state, runtime, time, first) {
    const c = (runtime && runtime.combat) || {};
    let pitch = -0.45, roll = first ? 0.12 : 0.16, px = 0, py = 0, pz = 0;
    if (c.blocking && !c.action) { pitch = .25; roll = first ? .85 : .65; px = first ? -.12 : .08; py = first ? .04 : -.02; }
    if (c.action) {
      const a = c.action;
      if (a.kind === 'dodge') { pitch = -1.05; roll = -.4; py = first ? -.12 : -.06; }
      else if (a.phase === 'telegraph') { const t = Math.max(0, Math.min(1, a.t / Math.max(.08, a.windup || .4))); pitch = -.45 - (a.kind === 'heavy' ? .72 : .48) * t; roll += (first ? .25 : .18) * t; py += (first ? .04 : -.03) * t; }
      else if (a.phase === 'active') { pitch = a.kind === 'heavy' ? 1.15 : .9; roll = first ? -.25 : -.2; px = first ? .05 : -.06; py = first ? -.02 : -.06; }
      else { const t = Math.max(0, Math.min(1, a.t / Math.max(.05, a.recover || .45))); const swing = Math.max(0, 1 - t * 3.4); pitch = -.45 + swing * (a.kind === 'heavy' ? 1.45 : 1.0); roll = (first ? .12 : .16) - swing * (first ? .36 : .28); py += -swing * (first ? .02 : .04); }
    }
    if (state && state.player && state.player.moving && !c.action) { const sp = (runtime && runtime.myRunning) ? 12 : 8; px += Math.sin(time * sp) * (first ? .012 : .008); py += Math.abs(Math.sin(time * sp)) * (first ? .016 : .012); }
    if (!first) { const cr = state && state.crouch ? .86 : 1; rig.group.scale.setScalar(cr); }
    rig.group.rotation.set(first ? -pitch : pitch, first ? .16 : .12, roll);
    if (first) rig.group.position.set(.35 + px, -.42 + py, -.62 + pz);
    else rig.group.position.set(-.36 + px, 1.05 + py, .16 + pz);
  }

  // ---------- 公共：动态交互标记 ----------
  function buildInteractMarkers(mapId, parent, kitRef) {
    const markers = [];
    for (const it of D.INTERACTABLES[mapId] || []) {
      if (it.kind === 'npc' || it.kind === 'npcspecial') continue;
      if (mapId === 'realworld' && it.kind === 'city') continue; // 城区建筑由门头招牌与 #fpPrompt 指引，避免几十个浮标遮挡街景
      const g = makeMarker(it.kind === 'patch' ? 0xe6b35e : it.kind === 'blackbox' ? 0xe6cfa0 : 0xe6bf7c);
      let pos;
      if (mapId === 'apartment') pos = apos(it.x, it.y, it.kind === 'patch' ? .8 : 1.72);
      else pos = rpos(it.x, it.y, it.kind === 'headset' ? 2.35 : 1.95);
      g.position.copy(pos); g.userData.itId = it.id; g.userData.baseY = pos.y; parent.add(g); markers.push(g);
    }
    return markers;
  }
  function buildEchoMarkers(mapId, parent) {
    const out = [];
    for (const e of D.ECHOES) {
      if (e.map !== mapId) continue;
      const g = makeMarker(0x7fd0c0); const pos = mapId === 'apartment' ? apos(e.x, e.y, 1.15) : rpos(e.x, e.y, 1.15);
      g.position.copy(pos); g.userData.echoId = e.id; g.userData.baseY = pos.y; g.scale.setScalar(.8); parent.add(g); out.push(g);
    }
    return out;
  }

  // ============================================================
  // 表世界 · 新沪老城区（第一人称 3D 大世界）
  // ============================================================
     // ---------- 表世界都市人物生成器：男女老少、身高体型、脸型五官、肤色、发型与穿搭均按 seed 唯一生成 ----------
    const FACE_TEX_CACHE = {};
    function personFaceTexture(seed, o) {
      const key = 'face|' + seed + '|' + o.gender + '|' + o.ageLabel;
      if (FACE_TEX_CACHE[key]) return FACE_TEX_CACHE[key];
      const R = mulberry((seed + 31) * 2654435 + 202607);
      const c = document.createElement('canvas'); c.width = 128; c.height = 160; const x = c.getContext('2d');
      // 眼睛参数：大小、眼距、眼角上扬/下垂、虹膜颜色
      const eyeGap = 43 + Math.floor(R() * 7) - 3, eyeY = 68 + Math.floor(R() * 5) - 2;
      const eyeW = (o.ageLabel === 'child' ? 19 : 16.5) + R() * 3, eyeH = (o.ageLabel === 'child' ? 12 : o.gender === 'f' ? 10.5 : 9.2) + R() * 2;
      const irisCols = ['#3a2517', '#4a2f1e', '#2a1c14', '#5c3a24', '#31514b', '#3c4c5e', '#6b4324']; const iris = irisCols[Math.floor(R() * irisCols.length)];
      const browCol = o.ageLabel === 'elder' ? (R() < .5 ? '#8b8580' : '#665d56') : o.hairColor === 'black' || o.hairColor === 'deep' ? '#261a16' : '#4a3126';
      const slant = (R() - .5) * 3.2;
      function drawEye(side) {
        const cx = 64 + side * eyeGap;
        x.save(); x.translate(cx, eyeY); x.rotate(slant * side * .025);
        // 眼白
        x.beginPath(); x.ellipse(0, 0, eyeW / 2, eyeH / 2, 0, 0, Math.PI * 2); x.fillStyle = 'rgba(242,238,229,.94)'; x.fill();
        // 虹膜 + 瞳孔 + 高光
        const ir = Math.min(eyeW, eyeH) * .33; x.beginPath(); x.arc(0, 0, ir, 0, Math.PI * 2); x.fillStyle = iris; x.fill();
        x.beginPath(); x.arc(0, 0, ir * .46, 0, Math.PI * 2); x.fillStyle = '#120c0a'; x.fill();
        x.beginPath(); x.arc(-ir * .35, -ir * .38, ir * .24, 0, Math.PI * 2); x.fillStyle = 'rgba(255,255,255,.88)'; x.fill();
        // 上眼线与睫毛
        x.beginPath(); x.ellipse(0, 0, eyeW / 2, eyeH / 2, 0, Math.PI * 1.04, Math.PI * 1.96); x.lineWidth = o.gender === 'f' ? 2.2 : 1.5; x.strokeStyle = '#2a1b17'; x.stroke();
        if (o.gender === 'f') { x.beginPath(); x.moveTo(side * eyeW * .46, -eyeH * .18); x.lineTo(side * eyeW * .68, -eyeH * .62); x.lineWidth = 1.4; x.strokeStyle = '#2a1b17'; x.stroke(); }
        // 眼袋/细纹
        if (o.ageLabel === 'elder' || o.ageLabel === 'middle') { x.beginPath(); x.ellipse(0, eyeH * .22, eyeW * .44, eyeH * .35, 0, .15, Math.PI - .15); x.lineWidth = 1; x.strokeStyle = 'rgba(96,66,52,.42)'; x.stroke(); }
        if (o.ageLabel === 'elder') { x.beginPath(); x.moveTo(side * eyeW * .55, 0); x.lineTo(side * (eyeW * .82 + 4), -4); x.moveTo(side * eyeW * .55, 2); x.lineTo(side * (eyeW * .88 + 3), 4); x.lineWidth = 1; x.strokeStyle = 'rgba(96,66,52,.38)'; x.stroke(); }
        // 双眼皮
        if (o.gender === 'f' || o.ageLabel === 'young') { x.beginPath(); x.ellipse(0, -1.2, eyeW * .46, eyeH * .48, 0, Math.PI * 1.12, Math.PI * 1.88); x.lineWidth = 1; x.strokeStyle = 'rgba(117,75,58,.42)'; x.stroke(); }
        x.restore();
      }
      drawEye(-1); drawEye(1);
      // 眉毛
      for (const side of [-1, 1]) {
        const bx = 64 + side * (eyeGap + (R() - .5) * 1.5), by = eyeY - eyeH - 11 - R() * 2, bw = eyeW * .78, tilt = (R() - .5) * 2.4 + (o.gender === 'f' ? side * 1.6 : -side * .4);
        x.beginPath(); x.moveTo(bx - side * bw, by + tilt); x.quadraticCurveTo(bx, by - (o.gender === 'f' ? 3.4 : 2.6), bx + side * bw, by - tilt); x.lineWidth = o.gender === 'f' ? 3.4 : 4.2; x.lineCap = 'round'; x.strokeStyle = browCol; x.stroke();
      }
      // 鼻子（立体鼻之外，画鼻梁阴影/鼻翼）
      x.beginPath(); x.moveTo(63, eyeY + 4); x.quadraticCurveTo(59, eyeY + 19, 56 + R() * 2, eyeY + 28); x.moveTo(65, eyeY + 4); x.quadraticCurveTo(70, eyeY + 20, 73 - R() * 2, eyeY + 28); x.lineWidth = 1.2; x.strokeStyle = 'rgba(112,73,54,.3)'; x.stroke();
      x.beginPath(); x.ellipse(60, eyeY + 30, 2.2, 1.2, .2, 0, Math.PI * 2); x.ellipse(68, eyeY + 30, 2.2, 1.2, -.2, 0, Math.PI * 2); x.fillStyle = 'rgba(78,48,37,.45)'; x.fill();
      // 嘴
      const mouthY = 114 + Math.floor(R() * 4) - 2, mouthW = (o.gender === 'f' ? 25 : 27) + R() * 5, smile = (R() - .35) * 3;
      x.beginPath(); x.moveTo(64 - mouthW / 2, mouthY); x.quadraticCurveTo(64, mouthY + smile - 4, 64 + mouthW / 2, mouthY); x.quadraticCurveTo(64, mouthY + 8 + smile, 64 - mouthW / 2, mouthY); x.closePath();
      x.fillStyle = o.gender === 'f' ? 'rgba(172,88,84,.92)' : o.ageLabel === 'elder' ? 'rgba(137,94,82,.86)' : 'rgba(155,98,85,.9)'; x.fill();
      x.beginPath(); x.moveTo(64 - mouthW / 2, mouthY); x.quadraticCurveTo(64, mouthY + 2.5 + smile, 64 + mouthW / 2, mouthY); x.lineWidth = 1.6; x.strokeStyle = 'rgba(88,48,44,.75)'; x.stroke();
      if (o.gender === 'f') { x.beginPath(); x.ellipse(64, mouthY + 3, mouthW * .2, 1.6, 0, 0, Math.PI * 2); x.fillStyle = 'rgba(255,190,180,.35)'; x.fill(); }
      // 脸颊腮红 / 雀斑 / 痣
      if (o.gender === 'f' || o.ageLabel === 'child') { for (const side of [-1, 1]) { const g = x.createRadialGradient(64 + side * 45, 96, 1, 64 + side * 45, 96, 17); g.addColorStop(0, 'rgba(218,115,102,.28)'); g.addColorStop(1, 'rgba(218,115,102,0)'); x.fillStyle = g; x.fillRect(24 + (side > 0 ? 45 : 0), 76, 44, 40); } }
      if (R() < .32) { for (let i = 0; i < 10; i++) { x.beginPath(); x.arc(39 + R() * 15 + (i % 2) * 38, 92 + R() * 11, .9 + R() * .6, 0, Math.PI * 2); x.fillStyle = 'rgba(108,69,48,.42)'; x.fill(); } }
      if (R() < .25) { x.beginPath(); x.arc(64 + (R() < .5 ? -1 : 1) * (29 + R() * 12), 86 + R() * 15, 1.5 + R() * .8, 0, Math.PI * 2); x.fillStyle = 'rgba(68,43,32,.72)'; x.fill(); }
      // 皱纹（中年 / 老年）
      if (o.ageLabel === 'middle' || o.ageLabel === 'elder') {
        const n = o.ageLabel === 'elder' ? 4 : 2; x.strokeStyle = 'rgba(104,70,54,.34)'; x.lineWidth = 1;
        for (let i = 0; i < n; i++) { x.beginPath(); x.moveTo(44 + i * 3, 30 + i * 4); x.quadraticCurveTo(64, 27 + i * 4, 84 - i * 3, 30 + i * 4); x.stroke(); }
        for (const side of [-1, 1]) { x.beginPath(); x.moveTo(64 + side * 14, 99); x.quadraticCurveTo(64 + side * 22, 107, 64 + side * 17, 119); x.stroke(); }
      }
      // 胡须（男性）
      if (o.gender === 'm' && o.ageLabel !== 'child' && (o.ageLabel === 'elder' || o.ageLabel === 'middle' || R() < .4)) {
        const beard = R();
        x.fillStyle = o.hairColor === 'white' || o.ageLabel === 'elder' ? 'rgba(145,138,128,.55)' : 'rgba(44,33,27,.62)';
        if (beard < .45) { x.beginPath(); x.ellipse(64, mouthY - 7, 19, 3.6, 0, Math.PI, Math.PI * 2); x.fill(); }
        else if (beard < .8) { x.beginPath(); x.ellipse(64, mouthY - 7, 20, 3.5, 0, Math.PI, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(64, mouthY + 17, 12 + R() * 7, 9 + R() * 5, 0, 0, Math.PI * 2); x.fill(); }
        else { x.beginPath(); x.ellipse(64, 136, 30, 16, 0, 0, Math.PI * 2); x.fill(); }
      }
      // 眼镜
      if (o.glasses) {
        x.strokeStyle = o.glassesColor || '#2a2420'; x.lineWidth = 2.2; x.fillStyle = 'rgba(160,205,225,.15)';
        for (const side of [-1, 1]) { const cx = 64 + side * eyeGap; x.beginPath(); x.roundRect ? x.roundRect(cx - eyeW / 2 - 4, eyeY - eyeH / 2 - 5, eyeW + 8, eyeH + 10, 6) : x.rect(cx - eyeW / 2 - 4, eyeY - eyeH / 2 - 5, eyeW + 8, eyeH + 10); x.fill(); x.stroke(); }
        x.beginPath(); x.moveTo(64 - eyeGap + eyeW / 2 + 4, eyeY); x.quadraticCurveTo(64, eyeY - 4, 64 + eyeGap - eyeW / 2 - 4, eyeY); x.stroke();
      }
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding || tex.encoding; tex.needsUpdate = true; FACE_TEX_CACHE[key] = tex; return tex;
    }
    function makePedestrian(color, pantsColor, seed, look) {
      seed = Number(seed) || 0; look = look || {}; const R = mulberry((seed + 7) * 2654435761 + 12345); const pick = arr => arr[Math.abs(Math.floor(R() * arr.length)) % arr.length];
      const gear = ((seed % 12) + 12) % 12;
      let gender = (seed + Math.floor(seed / 12)) % 2 === 0 ? 'f' : 'm';
      let ageLabel = gear <= 1 ? 'child' : gear <= 4 ? 'young' : gear <= 8 ? 'adult' : gear <= 10 ? 'middle' : 'elder';
      if (look.gender === 'f' || look.gender === 'm') gender = look.gender;
      if (['child', 'young', 'adult', 'middle', 'elder'].includes(look.age)) ageLabel = look.age;
      const child = ageLabel === 'child', female = gender === 'f', elder = ageLabel === 'elder', middle = ageLabel === 'middle', young = ageLabel === 'young', adult = ageLabel === 'adult';
      let height = child ? 1.06 + R() * .3 : elder ? 1.48 + R() * .11 : female ? 1.55 + R() * .12 : 1.64 + R() * .15;
      let build = child ? .92 : elder ? .93 : middle ? (female ? .98 : 1.08) + R() * .08 : (female ? .88 : .94) + R() * .1;
      if (look.height) height = look.height; if (look.build) build = look.build;
      const skinTones = [0xf2d2b6, 0xe8c3a0, 0xd9ad86, 0xc89468, 0xb47d52, 0x9c6842, 0xf5dcc4]; const skinTone = pick(skinTones);
      const topPalette = child ? [0xe7a94f, 0x6fa8c9, 0xd97b7b, 0x88be86, 0xf0cf77] : female ? [0xb64f5a, 0xd98a6c, 0xe7c28f, 0x6d9e9a, 0x8875a8, 0x7195bb, 0xc39a6b, 0x546e7a, 0xd1ad9c] : [0x355069, 0x4a5e4a, 0x6b4a3b, 0x2e3b45, 0x7a6b54, 0x394a5c, 0x8b5b44, 0x59636a, 0x48404d];
      const pantsPalette = [0x232a33, 0x2c3540, 0x3d4650, 0x5b5045, 0x6b6456, 0x39404a, 0x505b68, 0x4c3c31, 0x1e2026];
      const hairBase = elder ? pick([0xb8b3ae, 0x8c8782, 0xd4cec6]) : child ? pick([0x2a1c16, 0x4a2f1f, 0x6a4527]) : pick([0x1e1714, 0x2b1d17, 0x3b271b, 0x52341f, 0x6b4526, 0x8a6038, 0x3b2a3a, 0x5a2f2a]);
      let topColor = (color !== undefined && R() < .25) ? color : pick(topPalette);
      let pantsColor2 = (pantsColor !== undefined && R() < .35) ? pantsColor : pick(pantsPalette);
      let shoeColor = pick([0x1d1c1c, 0x302823, 0x3a3f46, 0xd2cbbb, 0x5a3b2b, 0x1f2b38]); const shoeMat = lam(shoeColor);
      if (look.topColor != null) topColor = look.topColor; if (look.pantsColor != null) pantsColor2 = look.pantsColor; if (look.shoeColor != null) shoeColor = look.shoeColor;
      const g = new THREE.Group(); g.name = 'city-person-' + seed;
      const S = new THREE.Group(); S.scale.setScalar(build); g.add(S); // 体型缩放（身高在最后统一缩放）
      const skin = lam(skinTone), topMat = lam(look.cropTop ? 0xf2efe6 : topColor), pantsMat = lam(pantsColor2), hairMat = lam(look.hairColor != null ? look.hairColor : hairBase);
      const legMats = pantsMat;
      // 腿：每条腿一个髋关节组，内含裤腿/裙裤与鞋
      const legPX = (female ? .078 : .088) * (child ? .85 : 1);
      const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-legPX, .84, 0); legR.position.set(-legPX, .84, 0); legL.position.x = -legPX; legR.position.x = legPX;
      const legY = child ? .82 : .84;
      for (const [lg, side] of [[legL, -1], [legR, 1]]) {
        const thighR = female ? .066 : .074, thighR2 = female ? .051 : .058;
        cyl(lg, thighR * build, thighR2 * build, .42, legMats, 0, -.21, 0, 8);
        if (look.flare) { cyl(lg, (female ? .05 : .058) * build, (female ? .084 : .092) * build, .37, legMats, 0, -.585, 0, 10); box(lg, .017, .17, .016, skin, 0, -.665, .08); } else cyl(lg, (female ? .048 : .055) * build, (female ? .036 : .043) * build, .37, legMats, 0, -.585, 0, 8);
        box(lg, (female ? .088 : .1) * build, .07, (female ? .215 : .235), shoeMat, 0, -.775, .045); if (look.sneakers) box(lg, (female ? .094 : .106) * build, .024, (female ? .224 : .244), lam(0xf0efe9), 0, -.817, .045);
      }
      S.add(legL); S.add(legR);
      // 髋与裙装 / 裤腰
      const dress = female && (young || middle || adult) && R() < .42;
      const skirtCol = dress ? (R() < .5 ? topColor : pick([0x3d5366, 0x6b3e45, 0x504160, 0x6b5945, 0x2d403f])) : null;
      sph(S, female ? .158 : .166, dress ? lam(skirtCol) : pantsMat, 0, .86, 0, 1.0, .52, .74);
      if (dress) { cyl(S, .145 * build, .245 * build, .36, lam(skirtCol), 0, .66, 0, 12); box(S, .34, .02, .3, lam(skirtCol), 0, .5, 0); }
      // 躯干：圆肩 + 收腰/腹部
      const shoulderW = (female ? .19 : .218) * build, torsoTop = (female ? .155 : .178) * build, torsoBottom = (female ? .118 : .145) * build;
      if (look.cropTop) { cyl(S, .128, .14, .135, skin, 0, .995, 0, 12); cyl(S, torsoTop, .126, .3, topMat, 0, 1.215, 0, 12); } else cyl(S, torsoTop, torsoBottom, .44, topMat, 0, 1.135, 0, 12);
      if (!dress) { const beltMat2 = lam(look.beltColor != null ? look.beltColor : 0x1f1c1a); const beltR = look.cropTop ? .148 : torsoBottom + .016; cyl(S, beltR, beltR, .05, beltMat2, 0, .95, 0, 12); if (look.beltRings) { box(S, .03, .032, .014, lam(0xc9ccd2), -.02, .95, beltR + .004); box(S, .03, .032, .014, lam(0xc9ccd2), .02, .95, beltR + .004); } else box(S, .052, .034, .014, lam(0xc9ccd2), 0, .95, beltR + .004); }
      sph(S, (female ? .176 : .2) * build, (look.openJacket && look.jacketColor != null) ? lam(look.jacketColor) : topMat, 0, 1.36, 0, 1.08, .44, .66);
      if (middle || elder) sph(S, (female ? .135 : .158) * build, topMat, 0, 1.04, .025, 1.0, .72, .88);
      if (female && (young || adult)) { sph(S, .062, topMat, -.066, 1.26, .095, 1, 1.0, .6); sph(S, .062, topMat, .066, 1.26, .095, 1, 1.0, .6); }
      // 领口 / 内搭 / 外套翻领 / 纽扣
      const shirtMat = lam(look.cropTop ? 0xf2efe6 : look.openCollar ? topColor : pick([0xe9e2d3, 0xd8dee4, 0xbcc8d2, 0x8e343c, 0x3f5e72, 0xe6c379]));
      cyl(S, .075, .062, .055, shirtMat, 0, 1.43, 0, 10);
      if (look.openCollar) { box(S, .05, .11, .014, skin, 0, 1.35, .152); const cf = lam(topColor); const cf1 = box(S, .048, .13, .016, cf, -.05, 1.37, .155); cf1.rotation.z = .42; const cf2 = box(S, .048, .13, .016, cf, .05, 1.37, .155); cf2.rotation.z = -.42; }
      let hasJacket = !child && R() < .45; if (look.jacket != null) hasJacket = !!look.jacket;
      const jacketColorVal = look.jacketColor != null ? look.jacketColor : pick([0x2d3945, 0x4a3d32, 0x3f4a3f, 0x5b3138, 0x26303a, 0x6b5d45]);
      if (hasJacket) {
        const jacket = lam(jacketColorVal);
        if (look.openJacket) { const lp1 = box(S, .07, .17, .02, jacket, -.085, 1.29, .142); lp1.rotation.z = .48; lp1.rotation.y = .18; const lp2 = box(S, .07, .17, .02, jacket, .085, 1.29, .142); lp2.rotation.z = -.48; lp2.rotation.y = -.18; }
        const jH = look.jacketCropped ? .32 : .42, jY = look.jacketCropped ? 1.19 : 1.13, jW = look.openJacket ? .115 : .085, jX = look.openJacket ? .066 : .072; box(S, jW, jH, .02, jacket, -jX, jY, .145); box(S, jW, jH, .02, jacket, jX, jY, .145);
        box(S, .045, .28, .018, shirtMat, 0, 1.22, .151);
        for (let i = 0; i < 3; i++) sph(S, .012, bas(0xb89a63), .025, 1.03 + i * .11, .154, 1, 1, .5);
      } else if (!dress) {
        for (let i = 0; i < 2; i++) sph(S, .012, bas(0xd9c9aa), 0, 1.04 + i * .13, .148, 1, 1, .5);
      }
      // 手臂（肩关节组：上臂 + 小臂 + 手；袖长随人）
      const armL = new THREE.Group(), armR = new THREE.Group(); const armY = 1.355;
      for (const [arm, side] of [[armL, -1], [armR, 1]]) {
        arm.position.set(side * (shoulderW + .036), armY, 0); arm.rotation.z = side * -.055;
        const sleeveMat = hasJacket ? lam(jacketColorVal) : topMat;
        const shortSleeve = !look.rollSleeves && (dress || young || child || R() < .35) && !hasJacket, roll = !!look.rollSleeves || R() < .3;
        cyl(arm, .058 * build, .047 * build, shortSleeve ? .19 : .3, shortSleeve ? sleeveMat : sleeveMat, 0, shortSleeve ? -.105 : -.15, 0, 8);
        cyl(arm, .046 * build, .035 * build, .27, (shortSleeve || roll) ? skin : sleeveMat, 0, shortSleeve ? -.36 : -.42, 0, 8);
        sph(arm, .041, skin, 0, -.575, 0, .82, 1.15, .7);
        if (look.watch && side === -1) { box(arm, .052, .03, .04, lam(0x1a1a1c), 0, -.5, 0); box(arm, .03, .022, .012, bas(0xdfe4ea), 0, -.5, .026); }
        if (roll) cyl(arm, .05 * build, .05 * build, .035, sleeveMat, 0, -.235, 0, 8);
        S.add(arm);
      }
      // 颈与头部组
      cyl(S, .052, .058, .1, skin, 0, 1.455, 0, 8);
      if (look.necklace) { cyl(S, .057, .057, .012, lam(0xc9ccd2), 0, 1.5, 0, 10); sph(S, .013, lam(0xdfe4ea), 0, 1.472, .056, 1, 1.3, .7); }
      const head = new THREE.Group(); head.position.set(0, 1.59, 0); S.add(head);
      const headK = child ? 1.22 : 1.0;
      sph(head, .134 * headK, skin, 0, 0, 0, .94, 1.06, .98);
      sph(head, .089 * headK, skin, 0, -.074, .026, .88, .72, .86);
      sph(head, .02 * (child ? .75 : elder ? 1.18 : 1), skin, 0, -.012, .132 * headK, .85, 1.5, .95);
      if (!elder || R() < .6) for (const side of [-1, 1]) sph(head, .031 * headK, skin, side * .131, .003, .0, .5, 1.0, .8);
      // 脸部贴图（眼、眉、鼻翼、嘴、胡须、皱纹、雀斑、眼镜）
      const glasses = !look.noExtras && (middle || elder || R() < .18) && R() < .55, glassesColor = pick(['#2a2420', '#5c4b3a', '#3a4048', '#8b6c43']);
      const faceTex = personFaceTexture(seed, { gender, ageLabel, hairColor: hairBase === 0x1e1714 || hairBase === 0x2b1d17 || hairBase === 0x3b271b ? 'black' : hairBase === 0x6b4526 || hairBase === 0x8a6038 ? 'brown' : elder && hairBase > 0x888888 ? 'white' : 'deep', glasses, glassesColor });
      const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); const face = new THREE.Mesh(new THREE.PlaneGeometry(.196 * headK, .245 * headK), faceMat); face.position.set(0, -.005, .139 * headK); head.add(face);
      // 发型：短发 / 波波头 / 长发 / 马尾 / 丸子头 / 光头 / 帽子
      const hairColMat = hairMat; const style = look.hairStyle || (female ? pick(['long', 'bob', 'ponytail', 'bun', 'long', 'short']) : (elder && R() < .45 ? 'bald' : child ? pick(['short', 'bowl']) : pick(['short', 'short', 'short', 'buzz', 'side'])));
      if (style !== 'bald') sph(head, .145 * headK, hairColMat, 0, .038, -.042, 1.02, .93, .9);
      if (style === 'short' || style === 'buzz' || style === 'side') {
        if (style !== 'buzz') box(head, .16 * headK, .042, .055, hairColMat, (style === 'side' ? .025 : 0), .09, .085);
        for (const side of [-1, 1]) box(head, .028, .075, .085, hairColMat, side * .126, .012, -.02);
      } else if (style === 'bowl') { box(head, .2 * headK, .05, .075, hairColMat, 0, .088, .075); for (const side of [-1, 1]) box(head, .04, .1, .1, hairColMat, side * .118, .0, -.005); }
      else if (style === 'bob') { for (const side of [-1, 1]) { box(head, .055, .19 * headK, .13, hairColMat, side * .116, -.065, -.015); sph(head, .065 * headK, hairColMat, side * .085, -.115, -.03, 1, .95, 1); } sph(head, .12 * headK, hairColMat, 0, -.07, -.092, 1.03, .9, .62); box(head, .165 * headK, .05, .05, hairColMat, 0, .083, .083); }
      else if (style === 'long') { for (const side of [-1, 1]) { box(head, .052, .3 * headK, .1, hairColMat, side * .12, -.13, -.02); box(head, .035, .22 * headK, .04, hairColMat, side * .112, -.06, .062); } sph(head, .125 * headK, hairColMat, 0, -.22, -.075, 1.06, 1.65, .56); box(head, .17 * headK, .045, .045, hairColMat, .012, .083, .085); }
      else if (style === 'ponytail') { for (const side of [-1, 1]) box(head, .04, .09 * headK, .09, hairColMat, side * .125, .015, -.02); cyl(head, .045 * headK, .03 * headK, .27 * headK, hairColMat, 0, -.11, -.135, 8).rotation.x = .24; sph(head, .05 * headK, hairColMat, 0, .105, -.09, 1, .9, 1); box(head, .1 * headK, .04, .045, hairColMat, 0, .093, .085); }
      else if (style === 'bun') { for (const side of [-1, 1]) box(head, .033, .1 * headK, .085, hairColMat, side * .125, .005, -.02); sph(head, .06 * headK, hairColMat, 0, .115, -.09, 1, 1, 1); box(head, .14 * headK, .04, .045, hairColMat, 0, .09, .08); }
      else if (style === 'bald') { for (const side of [-1, 1]) box(head, .024, .07, .08, hairColMat, side * .127, .03, -.04); }
      if (look.messyHair) { [[-.07, .108, .05, -.2], [0, .122, .02, .15], [.065, .11, .045, .3], [-.02, .115, -.04, -.1], [.04, .118, -.05, .2]].forEach(p => box(head, .05, .045, .075, hairColMat, p[0], p[1], p[2], p[3])); }
      if (look.bunPins) { [[-.045, .12, -.07], [.02, .135, -.085], [.055, .11, -.05], [-.01, .108, -.09]].forEach(p => sph(head, .014, lam(0xf4eee4), p[0], p[1], p[2], 1, 1, 1)); }
      if (look.sunglassesHead) { const frame = lam(0xe793a8), lens = lam(0x2b2226); box(head, .075, .03, .018, frame, -.05, .152, .05, .18); box(head, .075, .03, .018, frame, .05, .152, .05, -.18); box(head, .055, .02, .012, lens, -.05, .152, .062, .18); box(head, .055, .02, .012, lens, .05, .152, .062, -.18); box(head, .03, .012, .014, frame, 0, .154, .055); box(head, .1, .01, .012, frame, -.085, .15, -.02, .5); box(head, .1, .01, .012, frame, .085, .15, -.02, -.5); }
      // 帽子（一部分人物：鸭舌帽/渔夫帽/毛线帽）
      const hat = look.noExtras ? null : (R() < .16 ? pick(['cap', 'bucket', 'beanie']) : null);
      if (hat) {
        const hatMat = lam(pick([0x2e4054, 0x563c32, 0x3e4d3c, 0x6e5b48, 0x8b353e, 0x2e2f36]));
        if (hat === 'cap') { cyl(head, .132 * headK, .138 * headK, .085, hatMat, 0, .105, 0, 14); box(head, .18 * headK, .022, .13, hatMat, 0, .073, .14); sph(head, .022, hatMat, 0, .15, 0, 1, .6, 1); }
        else if (hat === 'bucket') { cyl(head, .12 * headK, .16 * headK, .095, hatMat, 0, .105, 0, 14); cyl(head, .21 * headK, .215 * headK, .022, hatMat, 0, .062, 0, 16); }
        else { sph(head, .14 * headK, hatMat, 0, .085, 0, 1.03, .75, 1.0); cyl(head, .135 * headK, .14 * headK, .04, hatMat, 0, .048, 0, 14); }
      }
      // 配饰：围巾 / 背包 / 单肩包 / 手提包 / 耳环 / 拐杖
      const scarf = !look.noExtras && (elder || middle || young) && R() < .32;
      if (scarf) { const scMat = lam(pick([0x8b3a3a, 0x3e566b, 0xa37b47, 0x4f6a58, 0x6f5a7e, 0xc7b089])); cyl(S, .098, .118, .075, scMat, 0, 1.445, 0, 12); box(S, .068, .3, .032, scMat, -.045, 1.27, .16); }
      const backpack = !look.noExtras && (child || (young && R() < .4)) && R() < .75;
      if (backpack) { const bpMat = lam(pick([0x3d5a73, 0x7a3f45, 0x4d6048, 0x8a6b46, 0x424a56])); box(S, .25, .31, .12, bpMat, 0, 1.17, -.175); box(S, .16, .13, .04, bpMat, 0, 1.05, -.245); for (const side of [-1, 1]) { box(S, .03, .27, .028, bpMat, side * .085, 1.28, .135); box(S, .03, .27, .028, bpMat, side * .085, 1.28, -.115); } box(S, .035, .045, .022, lam(0xb89a63), 0, 1.2, -.238); }
      if (female && !backpack && !child && !look.noExtras && R() < .35) { const bagMat = lam(pick([0x6a3a2c, 0x3e3e46, 0x7b5b3b, 0x994b5a])); const bag = box(S, .18, .2, .075, bagMat, .27, .9, -.03); box(S, .025, .48, .028, bagMat, .225, 1.16, -.03).rotation.z = -.28; box(S, .025, .42, .028, bagMat, -.225, 1.16, -.03).rotation.z = .28; }
      let cane = null;
      if (elder && gender === 'm' && R() < .75) { cane = new THREE.Group(); cane.position.set(.32, .02, .06); cyl(cane, .015, .02, .86, lam(0x4d3525), 0, .44, 0, 7); sph(cane, .036, lam(0x4d3525), 0, .88, 0, 1.1, .7, 1); S.add(cane); }
      if (female && (look.earrings || R() < .4)) for (const side of [-1, 1]) sph(head, .012, lam(look.earrings ? 0xdfe4ea : 0xd7b15e), side * .136, -.035, .01, 1, 1.6, 1);
      const walkFactor = child ? .9 : elder ? .68 : middle ? .86 : 1;
      g.scale.setScalar(height / 1.7);
      g.userData.legs = [legL, legR]; g.userData.arms = [armL, armR]; g.userData.head = head; g.userData.walkFactor = walkFactor; g.userData.person = { seed, gender, age: ageLabel, height: +height.toFixed(2), skinTone, hairStyle: style, topColor, pantsColor: pantsColor2, shoeColor, hat: hat || '', glasses, backpack, scarf, dress, cane: !!cane, preset: look.preset || '', acc: { belt: !dress, watch: !!look.watch, necklace: !!look.necklace, sunglassesHead: !!look.sunglassesHead, bunPins: !!look.bunPins, messyHair: !!look.messyHair, openCollar: !!look.openCollar, openJacket: !!look.openJacket, cropTop: !!look.cropTop, flare: !!look.flare, sneakers: !!look.sneakers, jacketCropped: !!look.jacketCropped, earrings: !!look.earrings, rollSleeves: !!look.rollSleeves, beltRings: !!look.beltRings } };
      return g;
    }
window.Game3DBuilders.cityPerson = makePedestrian; // 室内 NPC 复用（模块级，脚本加载即可用）
 Game3DBuilders.realworld = function () {
    const g = new THREE.Group(); g.name = 'realworld';
    const dyn = { glows: [], signs: [], markers: [], echoes: [], npcs: {}, filmGlows: [], lampMaterials: [], windowMats: [], lightPools: [], streetLights: [], nightStalls: [], poolTex: null };
    const rng = mulberry(20261231);

    // 天空：渐变 + 暮色云层 + 月亮
    const skyTex = canvasTex(1024, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#07111c'); gr.addColorStop(.35, '#162a3a'); gr.addColorStop(.62, '#4e4b55'); gr.addColorStop(.8, '#ad6d57'); gr.addColorStop(1, '#1a1e26'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const r = mulberry(555); for (let i = 0; i < 48; i++) { c.fillStyle = `rgba(225,205,185,${.04 + r() * .07})`; c.beginPath(); c.ellipse(r() * w, h * (.25 + r() * .42), 50 + r() * 170, 6 + r() * 18, 0, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(225,230,240,${.2 + r() * .5})`; c.fillRect(r() * w, r() * h * .42, 1.2, 1.2); }
      c.save(); c.shadowColor = '#fff2d0'; c.shadowBlur = 30; c.fillStyle = '#f0e6cf'; c.beginPath(); c.arc(w * .73, h * .22, 26, 0, Math.PI * 2); c.fill(); c.restore();
      c.fillStyle = 'rgba(12,15,25,.94)'; c.beginPath(); c.arc(w * .73 + 11, h * .22 - 5, 25, 0, Math.PI * 2); c.fill();
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false })); sky.position.set(0, 0, 0); g.add(sky);
    // 24 小时昼夜：第二层白昼天空（蓝天/积云/太阳光晕）与夜色天空交叉淡入；额外绘制可移动的太阳和月亮
    const daySkyTex = canvasTex(1024, 512, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a91ce'); gr.addColorStop(.38, '#86bde2'); gr.addColorStop(.7, '#cce3ee'); gr.addColorStop(.9, '#f0dcc3'); gr.addColorStop(1, '#c9c3b3'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const r = mulberry(991); for (let i = 0; i < 20; i++) { const cx = r() * w, cy = h * (.12 + r() * .42), cw = 55 + r() * 150, ch = 10 + r() * 20; c.fillStyle = `rgba(244,248,250,${.18 + r() * .24})`; c.beginPath(); c.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(cx + cw * .28, cy - ch * .42, cw * .48, ch * .85, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(cx - cw * .32, cy + ch * .18, cw * .42, ch * .7, 0, 0, Math.PI * 2); c.fill(); }
      c.save(); c.shadowColor = 'rgba(255,246,206,.95)'; c.shadowBlur = 46; c.fillStyle = 'rgba(255,250,225,.9)'; c.beginPath(); c.arc(w * .24, h * .2, 34, 0, Math.PI * 2); c.fill(); c.restore();
    });
    const daySky = new THREE.Mesh(new THREE.SphereGeometry(418, 32, 20), new THREE.MeshBasicMaterial({ map: daySkyTex, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true, opacity: 0 })); daySky.renderOrder = -9; sky.renderOrder = -10; g.add(daySky); dyn.daySky = daySky;
    const sunGroup = new THREE.Group(); const sunOuter = glowSprite(0xffecb8, 120, .7), sunCore = glowSprite(0xfffbe8, 36, 1); sunCore.userData.baseOpacity = 1; sunOuter.userData.baseOpacity = .7; sunGroup.add(sunOuter); sunGroup.add(sunCore); sunGroup.visible = false; g.add(sunGroup); dyn.sunGroup = sunGroup;
    const moonGroup = new THREE.Group(); const moonOuter = glowSprite(0xb9d4ff, 105, .5), moonCore = glowSprite(0xf2f6ff, 32, 1); moonOuter.userData.baseOpacity = .5; moonCore.userData.baseOpacity = 1; moonGroup.add(moonOuter); moonGroup.add(moonCore); moonGroup.visible = false; g.add(moonGroup); dyn.moonGroup = moonGroup;

    // 地面：道路、人行道、路缘、车道线、斑马线、水洼
    floorPlane(g, 116, 13.2, floorMat('asphalt', 116, 13.2, 3.2), 0, -0.012, 8.1);
    box(g, 116, .12, .28, lam(0x171c23), 0, .01, 1.5); box(g, 116, .16, .3, lam(0x2d3740), 0, .03, 14.75);
    floorPlane(g, 116, 3.6, floorMat('sidewalk', 116, 3.6, 2.2), 0, .014, -.34);
    floorPlane(g, 116, 2.0, floorMat('sidewalk', 116, 2.0, 2.2), 0, .014, 15.75);
    for (let x = -53; x < 54; x += 6.4) box(g, 2.2, .012, .12, bas(0xcdbb87, { transparent: true, opacity: .5 }), x, .006, 8.4);
    for (const cx of [-23.5, 17.2]) for (let i = 0; i < 7; i++) box(g, 2.9, .012, .42, bas(0xcfd5d0, { transparent: true, opacity: .42 }), cx, .008, 3.3 + i * .68);
    // 水洼（路面反光）
    const puddleMat = new THREE.MeshPhongMaterial({ color: 0x1b2a36, specular: 0xc9a276, shininess: 140, transparent: true, opacity: .58 });
    [[-40.5, 6.2, 2.3], [-11.8, 10.3, 3.4], [7.2, 5.4, 2.0], [23.2, 11.4, 2.6], [42.4, 7.8, 3.2]].forEach(p => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 22), puddleMat); m.rotation.x = -Math.PI / 2; m.scale.set(p[2], .34, 1); m.position.set(p[0], .018, p[1]); g.add(m); });

    // 建筑辅助：窗户、外墙、屋顶
    const trim = moldings(g), panes = new Map();
    function addWindow(bg, x, y, z, w, h, lit, color) {
      const variant = Math.floor(hash(x, y) * 4), key = (lit ? color : 0) + ':' + variant;
      if (!panes.has(key)) {
        const map = canvasTex(256, 256, c => {
          const grad = c.createLinearGradient(0, 0, 45, 256);
          grad.addColorStop(0, lit ? '#ffefd0' : '#49647c'); grad.addColorStop(1, lit ? '#814128' : '#081321');
          c.fillStyle = grad; c.fillRect(0, 0, 256, 256);
          for (let i = 0; i < 256; i += 4) {
            if (i > 24 + variant * 23 && i < 180 + variant * 18) continue;
            c.fillStyle = `rgba(12,10,18,${.44 + .23 * Math.sin(i * .32)})`; c.fillRect(i, 0, 4, 256);
          }
          c.fillStyle = '#030a1277'; c.fillRect(0, 0, 256, 12);
          for (let j = 0; j < variant; j++) c.fillRect(18 + j * 36, 211 - j * 13, 33, 90);
          c.transform(1, 0, -.5, 1, 0, 0); c.fillStyle = '#c1deff18'; c.fillRect(165, 0, 39, 256); c.fillRect(210, 0, 7, 256);
        });
        panes.set(key, new THREE.MeshBasicMaterial({ map, color: lit ? color : 0xbbcbdc }));
      }
      plane(bg, w, h, panes.get(key), x, y, z + .024);
      for (const side of [-1, 1]) {
        trim(.085, h + .18, .16, 0x44505b, x + side * (w / 2 + .04), y, z + .055);
        trim(w, .075, .14, 0x222b36, x, y + side * h / 2, z + .045);
      }
      trim(.04, h, .075, 0x131924, x, y, z + .068);
      trim(w, .04, .078, 0x131924, x, y + h * .21, z + .068);
      trim(w + .34, .095, .32, 0x58616a, x, y - h / 2 - .085, z + .105);
      trim(w + .21, .085, .04, 0x111820, x, y - h / 2 - .175, z);
      if (lit) { const sp = glowSprite(color, Math.max(w, h) * 1.6, .14); sp.position.set(x, y, z + .12); bg.add(sp); }
    }
    function windowsGrid(bg, x0, x1, zFace, yBase, yTop, rows, cols, litRatio, seed, warm) {
      const span = x1 - x0, cellW = span / cols, cellH = (yTop - yBase) / rows;
      for (let r = 1; r < rows; r++) {
        const y = yBase + r * cellH;
        trim(span + .35, .1, .24, 0x515968, (x0 + x1) / 2, y, zFace + .065);
        trim(span + .35, .13, .06, 0x161c28, (x0 + x1) / 2, y - .105, zFace + .01);
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const h1 = hash(seed * 13 + r * 7 + c * 3, 5), lit = h1 < litRatio, col = h1 < litRatio * .35 ? 0xa9d7cf : (warm || 0xeab875);
        addWindow(bg, x0 + (c + .5) * cellW, yBase + (r + .5) * cellH, zFace + .02, Math.min(1.05, cellW * .48), Math.min(1.35, cellH * .46), lit, col);
      }
    }
    function buildingShell(x0, x1, depth, height, color, roofColor, frontZ) {
      const zFront = frontZ === undefined ? -2 : frontZ; const w = x1 - x0, cx = (x0 + x1) / 2, cz = zFront - depth / 2;
      const modern = color === 0x16232d, stone = modern || color === 0x33465c;
      const map = canvasTex(512, 512, c => {
        const r = mulberry(color), rows = stone ? 4 : 16, cols = stone ? 2 : 6;
        const bw = 512 / cols, bh = 512 / rows;
        c.fillStyle = '#' + color.toString(16).padStart(6, '0'); c.fillRect(0, 0, 512, 512);
        for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
          const x = (i + (!stone && j % 2 ? .5 : 0)) * bw, y = j * bh;
          c.fillStyle = `rgba(200,202,204,${.015 + r() * .105})`; c.fillRect(x, y, bw, bh);
          c.fillStyle = '#070c1499'; c.fillRect(x, y, bw, 3); c.fillRect(x, y, 3, bh);
          c.fillStyle = '#ede3ca33'; c.fillRect(x + 3, y + 3, bw - 3, 1.5);
        }
        grain(c, color, stone ? 8 : 22);
      });
      const shell = box(g, w, height, depth, relief(map, .09), cx, height / 2, cz);
      clad(shell, stone ? 2.8 : 2.15, stone ? 2.8 : 2.15);
      const edge = modern ? 0x497687 : 0x4a5058;
      trim(w + .66, .09, depth + .66, edge, cx, height + .46, cz);
      trim(w + .28, .17, depth + .28, 0x101822, cx, height - .1, cz);
      trim(w + .08, .35, depth + .08, 0x1c232d, cx, .18, cz);
      if (height > 5) {
        trim(w * .34, 1.18, 3, 0x242b33, cx - w * .18, height + 1.03, cz);
        trim(w * .34 + .24, .12, 3.25, edge, cx - w * .18, height + 1.65, cz);
        for (const side of [-1, 1]) {
          const x = cx + side * (w / 2 - .18);
          trim(.32, height, .21, edge, x, height / 2, zFront);
          trim(.14, height, .26, 0x1b2834, x, height / 2, zFront + .035);
          for (let y = 1; y < height; y += 2.8) trim(.23, .075, .32, 0x73818b, x, y, zFront + .04);
        }
      }
      box(g, w + .5, .45, depth + .5, lam(roofColor || 0x1a222d), cx, height + .2, cz);
      // 腰线
      box(g, w + .12, .16, depth + .12, lam(new THREE.Color(color).multiplyScalar(1.22).getHex()), cx, 3.7, cz);
      return { w, cx, cz, zFront };
    }
    function signBoard(text, x, y, z, mw, mh, opts) {
      const sm = signMesh(Object.assign({ lines: [{ text, size: 62, color: '#f0ddbd', glow: true }], w: 640, h: 150, bg: 'rgba(8,12,18,.94)', border: 'rgba(223,181,115,.6)' }, opts || {}, { mw, mh })); sm.position.set(x, y, z); g.add(sm); dyn.signs.push(sm); return sm;
    }
    function door(x, z, w, h, color, glass) {
      trim(w + .88, .14, 1.12, 0x212830, x, h + .22, z + .52);
      trim(w + .9, .045, .08, 0x959291, x, h + .25, z + 1.06);
      for (const side of [-1, 1]) {
        trim(.1, h, .28, 0x46505a, x + side * (w / 2 + .115), h / 2, z + .12);
        trim(w * .39, h * .64, .05, 0x101d2b, x + side * w * .245, h * .57, z + .136);
        trim(.035, .46, .09, 0xcfb285, x + side * .12, h * .48, z + .20);
      }
      box(g, w + .24, h + .12, .18, lam(0x161b21), x, h / 2 + .03, z + .03);
      box(g, w, h, .1, lam(color), x, h / 2, z + .09); box(g, .05, h * .82, .06, bas(glass || 0x5f8e9f), x, h / 2, z + .15);
      box(g, w + .5, .16, .7, lam(0x303a44), x, .08, z + .34); box(g, w + .7, .08, .9, lam(0x222a32), x, .02, z + .46);
    }

    // 1) 出租屋
    const apt = buildingShell(-50, -40, 10.6, 13.8, 0x343e4a, 0x1a222d);
    windowsGrid(g, -49.2, -40.8, -2, 4.3, 13.1, 3, 4, .32, 101, 0xe8b878);
    signBoard('出租屋', -45, 4.05, -1.93, 2.3, .46, { w: 360, h: 96 });
    door(-45.2, -2, 1.35, 2.35, 0x4c3528, 0x7d9aa2);
    for (let i = 0; i < 3; i++) box(g, 1.25, .55, .35, lam(0x242e37), -48.2 + i * 2.6, 5.4 + (i % 2) * 1.5, -1.85);
    const homeSp = glowSprite(0xf0b573, 2.6, .35); homeSp.position.set(-45.2, 2.8, -1.4); g.add(homeSp);
    // 晾衣绳与旧招牌
    box(g, 1.7, .04, .04, lam(0x2b3540), -47, 8.5, -1.5); for (let i = 0; i < 4; i++) box(g, .3, .55, .03, lam([0x8aa1aa, 0xba8d78, 0x786f8e, 0xa7b2a2][i]), -47.65 + i * .42, 8.16, -1.5);

    // 2) 来生旧货店（焦黑废墟）
    const ru = buildingShell(-38.4, -28.4, 8.4, 4.6, 0x221d20, 0x0c0b0e, -1.95);
    // 焦黑断裂外墙：前墙只留两侧与上方残梁
    box(g, .8, 4.4, .55, lam(0x171316), -38.0, 2.2, -1.8); box(g, .9, 4.1, .55, lam(0x1a1517), -28.72, 2.05, -1.8);
    box(g, 6.6, .55, .5, lam(0x1b1517), -33.8, 4.35, -1.8, .03);
    for (let i = 0; i < 5; i++) { const beam = box(g, .15, 2.2 + hash(i, 71) * 1.8, .15, lam(0x141113), -37.2 + i * 1.8 + hash(i, 73) * .7, 2.0, -2.0 + i * .15); beam.rotation.z = (hash(i, 72) - .5) * 1.3; beam.rotation.x = (hash(i, 74) - .5) * .7; }
    // 残破的窗框与门
    for (const wx of [-36.4, -31.0]) { box(g, 1.45, 1.65, .13, lam(0x0c0b0d), wx, 2.2, -1.86); box(g, 1.2, 1.4, .08, lam(0x050608), wx, 2.2, -1.78); box(g, 1.25, .07, .1, lam(0x3a2e27), wx, 2.35, -1.72, .3); }
    signBoard('来 生 旧 货 店', -33.4, 3.58, -1.68, 4.6, .82, { w: 640, h: 120, bg: 'rgba(9,8,9,.9)', border: 'rgba(226,156,105,.38)', lines: [{ text: '来 生 旧 货 店', size: 70, color: 'rgba(226,170,119,.82)', glow: true }] });
    // 焦土、灰烬与警戒线
    const ash = new THREE.Mesh(new THREE.CircleGeometry(1, 18), lam(0x141113)); ash.rotation.x = -Math.PI / 2; ash.scale.set(3.9, 1.3, 1); ash.position.set(-33.4, .022, -1.3); g.add(ash);
    for (let i = 0; i < 6; i++) sph(g, .25 + hash(i, 77) * .22, lam(0x252225), -36.3 + i * 1.05, .14, -0.9 + hash(i, 78) * .5, 1.4, .45, 1);
    const tapeMat = bas(0xd6b54e, { transparent: true, opacity: .78 });
    box(g, 9.2, .07, .02, tapeMat, -33.4, 1.15, .25, .02); box(g, 8.8, .07, .02, tapeMat, -33.4, .68, .75, -.03);
    for (let i = 0; i < 3; i++) box(g, .09, 1.2, .09, lam(0x282b2f), -37.8 + i * 4.2, .6, .48);
    box(g, 1.1, .38, .06, lam(0xc5ab58), -30.2, 1.0, .32); // 危险牌
    signMesh({ text: '危 险', size: 70, w: 256, h: 96, bg: '#c5ab58', color: '#211b0e', border: '#5d4b1c', mw: 1.1, mh: .42 }).position.set(-30.2, 1.0, .36); // 另加立体牌面
    const signWarn = signMesh({ text: '危 险', size: 70, w: 256, h: 96, bg: '#c5ab58', color: '#211b0e', border: '#5d4b1c', mw: 1.05, mh: .38 }); signWarn.position.set(-30.2, 1.0, .365); g.add(signWarn);
    const ember = new THREE.PointLight(0xff7b45, .8, 6, 2); ember.position.set(-33.6, 1.1, -3); g.add(ember); dyn.ember = ember;

    // 3) 幸福路派出所
    const ps = buildingShell(-26.4, -14.4, 10.2, 13.2, 0x33465c, 0x1a2532);
    windowsGrid(g, -25.8, -15, -2, 4.25, 12.7, 3, 4, .42, 203, 0xe1c28c);
    // 蓝色警徽与灯箱
    const badge = new THREE.Group(); badge.position.set(-22.6, 10.2, -1.86);
    cyl(badge, .55, .55, .08, lam(0x9ebbd7), 0, 0, 0, 20).rotation.x = Math.PI / 2; cyl(badge, .38, .38, .1, lam(0x223959), 0, 0, .02, 20).rotation.x = Math.PI / 2; box(badge, .14, .4, .04, bas(0xdbe7f2), 0, 0, .08); box(badge, .32, .1, .04, bas(0xdbe7f2), 0, 0, .08); g.add(badge);
    signBoard('幸福路派出所', -20.4, 3.95, -1.88, 6.1, .72, { w: 640, h: 100, bg: 'rgba(9,24,42,.95)', border: 'rgba(127,189,238,.8)', lines: [{ text: '幸福路派出所', size: 62, color: '#c9e4ff', glow: true }] });
    signBoard('有困难 · 找警察', -20.4, 3.42, -1.86, 3.2, .28, { border: false, bg: 'rgba(6,16,30,.65)', lines: [{ text: '有困难 · 找警察', size: 40, color: 'rgba(200,225,245,.8)' }] });
    door(-20.4, -2, 2.1, 2.5, 0x1c344d, 0x7fb5d8);
    // 公告栏、警用摩托、蓝红灯
    box(g, 2.0, 1.45, .12, lam(0x1d2e42), -16.6, 1.7, -1.82); for (let i = 0; i < 4; i++) box(g, .42, .55, .03, bas(0xd1d3c8), -17.3 + i * .44, 1.78, -1.73 - (i % 2) * .04);
    const policeGlow = new THREE.PointLight(0x6eb1ef, .9, 8, 2); policeGlow.position.set(-20.4, 3.1, -0.6); g.add(policeGlow); dyn.policeGlow = policeGlow;
    const bike = new THREE.Group(); bike.position.set(-21.5, .02, 1.6); bike.rotation.y = .35;
    for (const wx of [-.58, .58]) { const wh = cyl(bike, .34, .34, .12, lam(0x0e1115), wx, .34, 0, 16); wh.rotation.z = Math.PI / 2; wh.material = new THREE.MeshLambertMaterial({ color: 0x0f1318 }); cyl(bike, .19, .19, .14, lam(0x5f6a72), wx, .34, 0, 12).rotation.z = Math.PI / 2; }
    box(bike, 1.15, .28, .36, lam(0x27384d), 0, .62, 0); box(bike, .52, .24, .32, lam(0x1a2430), -.15, .86, 0); box(bike, .1, .62, .08, lam(0x8a979f), .45, .88, 0).rotation.z = -.25; box(bike, .38, .09, .3, lam(0x121920), .33, 1.09, 0); sph(bike, .07, bas(0x7cb6ee), .24, 1.17, 0); sph(bike, .07, bas(0xe16666), .42, 1.17, 0); g.add(bike);

    // 4) 深空科技体验馆
    const dk = buildingShell(-12.4, 0.8, 10.4, 11.2, 0x16232d, 0x0b121a);
    // 体验馆的竖向遮阳翼与玻璃顶层
    for (let i = 0; i < 10; i++) {
      const x = -11.2 + i * 1.2;
      box(g, 1.14, 2.46, .1, phong(0x285569), x, 9.42, -1.96);
      trim(.065, 2.64, .4, 0x708e99, x - .57, 9.42, -1.82);
    }
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const x = -5.8 + side * (4.63 + i * .42);
      trim(.13, 4.05, .68, 0x405c6e, x, 5.96, -1.72);
      box(g, .036, 3.92, .035, bas(0x529ead), x, 5.96, -1.37);
    }
    // 发光玻璃立面
    for (let i = 0; i < 6; i++) { box(g, 1.36, 2.2, .06, new THREE.MeshLambertMaterial({ color: 0x254b5c, emissive: 0x3d93a8, emissiveIntensity: .42 }), -11.35 + i * 1.86, 1.45, -1.86); box(g, .08, 2.25, .1, lam(0x0a1219), -12.1 + i * 1.86, 1.45, -1.82); }
    // LED 大屏
    const ledTex = canvasTex(1024, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#06131c'); gr.addColorStop(.5, '#0c2d3a'); gr.addColorStop(1, '#071622'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(127,220,238,.7)'; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14);
      c.fillStyle = '#9fe7f2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = '#5ed6e8'; c.shadowBlur = 16; c.font = '700 74px "Microsoft YaHei",sans-serif'; c.fillText('深空科技体验馆', w / 2, 76); c.shadowBlur = 8; c.font = '500 38px "Microsoft YaHei",sans-serif'; c.fillStyle = '#d2e3df'; c.fillText('《完美人生》 · 第六次内测', w / 2, 152); c.font = '500 30px "KaiTi",serif'; c.fillStyle = '#8fd6cf'; c.fillText('滋养灵魂 · 安抚身心 · 零点开服', w / 2, 208);
    });
    const led = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 2.3), new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false })); led.position.set(-5.8, 6.25, -1.85); g.add(led); dyn.ledMat = led.material;
    const ledGlow = glowSprite(0x66d9e8, 12, .25); ledGlow.position.set(-5.8, 6.1, -1.2); g.add(ledGlow); dyn.ledGlow = ledGlow;
    signBoard('完美人生 · 第六次内测', -5.4, 3.55, -1.86, 6.2, .5, { w: 700, h: 80, bg: 'rgba(5,25,35,.9)', border: 'rgba(127,220,238,.8)', lines: [{ text: '完美人生 · 第六次内测', size: 48, color: '#b9f0f5', glow: true }] });
    door(-5.4, -2, 2.5, 2.6, 0x153747, 0x99d9e8);
    // 全息接待台/展旗
    const booth = new THREE.Group(); booth.position.set(-9.1, 0, -.6);
    box(booth, 1.7, 1.05, .75, lam(0x22323d), 0, .52, 0); box(booth, 1.8, .12, .85, bas(0x58b9c9), 0, 1.08, 0); box(booth, 1.2, .16, .04, bas(0x9de4ec), 0, .85, .39); g.add(booth);
    const holo = new THREE.Group(); holo.position.set(-10.6, 2.0, -.8); const holoMat = bas(0x7ed9e8, { transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false }); const holo1 = new THREE.Mesh(new THREE.OctahedronGeometry(.55, 0), holoMat); holo.add(holo1); const holoRing = new THREE.Mesh(new THREE.TorusGeometry(.82, .025, 6, 32), bas(0x9de4ec, { transparent: true, opacity: .45, blending: THREE.AdditiveBlending })); holoRing.rotation.x = 1.2; holo.add(holoRing); g.add(holo); dyn.holo = holo; dyn.holoRing = holoRing;

    // 5) 北街 15 号院 · 《恶之花》片场
    const film = buildingShell(2.8, 16.8, 10.6, 12.2, 0x261d28, 0x120e15);
    windowsGrid(g, 4, 15.6, -2, 6.2, 11.75, 2, 4, .22, 307, 0xd7989e);
    // 门楼 / 大牌匾
    box(g, 10.4, 1.15, .3, lam(0x1a121d), 9.8, 4.85, -1.82); box(g, 10.55, .1, .38, bas(0xe2a2ac, { transparent: true, opacity: .32 }), 9.8, 4.28, -1.7); box(g, 10.55, .1, .38, bas(0xe2a2ac, { transparent: true, opacity: .32 }), 9.8, 5.42, -1.7);
    signBoard('北街 15 号院 · 恶之花', 9.8, 4.87, -1.62, 9.3, .92, { w: 900, h: 118, bg: 'rgba(13,8,14,.97)', border: 'rgba(229,170,191,.8)', lines: [{ text: '北街 15 号院 · 恶之花', size: 70, color: '#f2d0d9', glow: true }] });
    // 红毯与片场入口
    const redCarpetMat = floorMat('carpetRed', 3.2, 4.0, 1.2); floorPlane(g, 3.1, 3.8, redCarpetMat, 9.8, .026, -.45);
    door(9.8, -2, 2.3, 2.85, 0x351c27, 0x8d5861);
    signBoard('15', 9.8, 3.64, -1.86, .72, .6, { w: 180, h: 150, lines: [{ text: '15', size: 110, color: '#d9b693' }] });
    // 剧院灯箱双排暖光灯泡共享球体和材质。
    const bulbs = new THREE.InstancedMesh(sphGeo(.042, 8, 6), bas(0xffdbab), 64);
    for (let i = 0; i < 64; i++) bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(4.84 + (i % 32) * .32, i < 32 ? 4.27 : 5.43, -1.48));
    g.add(bulbs);
    const filmGlows = [[6.2, 2.35, -.6, 0xffdca2], [13.4, 2.35, -.6, 0xffb08b]];
    filmGlows.forEach((p, i) => {
      const lg = new THREE.Group(); lg.position.set(p[0], 0, p[2]);
      for (const dx of [-.42, .42, 0]) { const leg = cyl(lg, .035, .035, 2.45, lam(0x1e2830), dx * .6, 1.2, dx === 0 ? .25 : -.05, 6); leg.rotation.x = dx === 0 ? .2 : -.1; leg.rotation.z = dx * .45; }
      box(lg, .9, .16, .22, lam(0x1d262e), 0, 2.42, 0); const disc = new THREE.Mesh(new THREE.CircleGeometry(.34, 20), bas(p[3])); disc.position.set(0, 2.3, .25); lg.add(disc);
      const sp = glowSprite(p[3], 3.6, .55); sp.position.set(.25, 2.3, .7); lg.add(sp); g.add(lg); dyn.filmGlows.push({ sp, disc, base: .55, ph: i * 2.1 });
    });
    // 海报板 + 红幕
    const posterDefs = [
      { x: 5.0, title: '恶之花', sub: '真实悬案改编', bg: '#8f3542', col: '#f4decd' },
      { x: 7.45, title: '人体拼图', sub: '别给凶手假结局', bg: '#4d3d52', col: '#eadcc9' },
      { x: 12.25, title: '双生', sub: '一人分饰两角', bg: '#403654', col: '#e8decf' },
      { x: 14.55, title: '真相', sub: '我们只要真相', bg: '#55232b', col: '#f1d9bf' }
    ];
    posterDefs.forEach(p => {
      const tex = canvasTex(256, 360, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, p.bg); gr.addColorStop(1, '#120e15'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(240,220,200,.35)'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); c.textAlign = 'center'; c.fillStyle = p.col; c.font = '700 66px "KaiTi",serif'; c.fillText(p.title, w / 2, h * .36); c.font = '500 24px "Microsoft YaHei",sans-serif'; c.fillStyle = 'rgba(240,225,205,.78)'; c.fillText(p.sub, w / 2, h * .62); c.fillStyle = 'rgba(235,205,160,.4)'; c.fillRect(w * .2, h * .86, w * .6, 3); });
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.04), new THREE.MeshLambertMaterial({ map: tex })); pm.position.set(p.x, 2.05, -1.86); g.add(pm);
    });
    box(g, 9.6, .07, .06, bas(0x912f3f), 9.8, 3.62, -1.8); // 红色雨棚边
    // 场记板造型招牌
    const clap = new THREE.Group(); clap.position.set(11.65, 3.66, -1.7); clap.rotation.z = -.06; box(clap, 1.2, .6, .08, lam(0x171419), 0, 0, 0);
    const clapSign = signMesh({ lines: [{ text: 'CUT', size: 92, color: '#e48d88' }, { text: '第 1 场 · 第 2 镜', size: 34, color: 'rgba(225,212,190,.7)' }], w: 320, h: 160, bg: 'transparent', border: false, mw: 1.2, mh: .6 }); clapSign.position.set(0, 0, .05); clap.add(clapSign); g.add(clap);
    // 电影海报边框与取景框
    for (const px of [5.0, 7.45, 12.25, 14.55]) box(g, 1.58, .08, .12, lam(0x1a151a), px, 3.15, -1.82);

    // 6) 北街 21 号院
    const n21 = buildingShell(18.8, 31.6, 10.8, 12.6, 0x35373a, 0x181b20);
    windowsGrid(g, 19.4, 31, -2, 4.1, 12.1, 3, 5, .34, 410, 0xe9b97a);
    signBoard('北街21号院', 25.2, 3.72, -1.86, 4.0, .55, { w: 500, h: 90, bg: 'rgba(10,11,13,.94)', border: 'rgba(216,176,125,.55)', lines: [{ text: '北街21号院', size: 60, color: '#e3c693', glow: false }] });
    door(24.4, -2, 1.5, 2.4, 0x453326, 0x8ea0a7);
    // 旧空调、阳台栏杆、门口灵坛式白花
    for (let i = 0; i < 4; i++) { box(g, 1.0, .62, .4, lam(0x4e5559), 20.0 + i * 2.7, 5.6 + (i % 2) * 2.1, -1.8); box(g, .84, .5, .04, lam(0x23292d), 20.0 + i * 2.7, 5.6 + (i % 2) * 2.1, -1.58); }
    for (let b = 0; b < 2; b++) { const bx = 22.2 + b * 4.4; box(g, 3.2, .12, .9, lam(0x2a3037), bx, 7.45 + b * .9, -1.5); for (let k = 0; k < 5; k++) cyl(g, .03, .03, .85, lam(0x121a22), bx - 1.4 + k * .7, 7.95 + b * .9, -1.06, 6); box(g, 3.2, .06, .06, lam(0x121a22), bx, 8.38 + b * .9, -1.06); }
    // 魏家门口的白花与旧相片式门牌
    box(g, .5, .32, .35, lam(0x3a302a), 23.15, .17, -1.35); for (let i = 0; i < 4; i++) sph(g, .07, lam(0xd6d3c5), 23.0 + i * .07, .42 + (i % 2) * .05, -1.33, 1, 1, 1); box(g, 2.2, .55, .08, lam(0x2f3237), 27.0, 5.5, -1.82); box(g, 1.5, .22, .04, bas(0xcfc7ae), 27.0, 5.5, -1.77);
    const home21Sp = glowSprite(0xe7b678, 2.2, .3); home21Sp.position.set(24.4, 2.95, -1.35); g.add(home21Sp);

    // 7) 幸福福利院旧址
    const orph = buildingShell(34.4, 48.4, 9.2, 10.3, 0x2c3640, 0x131a22);
    windowsGrid(g, 35.2, 47.6, -2, 3.7, 9.7, 2, 5, .16, 523, 0x99b5bf);
    signBoard('幸福福利院（旧址）', 41.4, 3.75, -1.86, 6.4, .64, { w: 720, h: 100, bg: 'rgba(8,12,17,.95)', border: 'rgba(155,175,184,.5)', lines: [{ text: '幸福福利院（旧址）', size: 58, color: '#b5c0c0', glow: false }] });
    door(41.4, -2, 2.2, 2.55, 0x283844, 0x657784);
    // 围墙、铁栏杆与铁门
    for (let i = 0; i < 20; i++) { const px = 35.4 + i * .62; if (Math.abs(px - 39.4) < 1.25) continue; cyl(g, .03, .03, 2.1, lam(0x1a232c), px, 1.17, -.78, 6); }
    box(g, 11.7, .1, .1, lam(0x1a232c), 41.4, 2.2, -.78); box(g, 11.8, .3, .4, lam(0x293340), 41.4, .15, -.78);
    for (const gx of [38.15, 40.65]) { box(g, .14, 2.5, .14, lam(0x1a232c), gx, 1.28, -.78); } box(g, 1.6, .08, .1, lam(0x1a232c), 39.4, 1.9, -.78); box(g, 1.6, .08, .1, lam(0x1a232c), 39.4, .55, -.78); for (let k = 0; k < 4; k++) cyl(g, .025, .025, 1.5, lam(0x1a232c), 38.8 + k * .4, 1.2, -.78, 6);
    signBoard('老城区幸福福利院', 39.4, 2.9, -.72, 3.3, .36, { w: 420, h: 64, bg: 'rgba(8,12,17,.88)', border: 'rgba(155,175,184,.35)', lines: [{ text: '老城区幸福福利院', size: 40, color: 'rgba(205,214,215,.82)' }] });

    // 树（沿街 + 南侧）
    trim.finish();
    function tree(x, z, h, seed) {
      const tg = new THREE.Group(); tg.position.set(x, 0, z); cyl(tg, .14, .21, h, lam(0x2c231c), 0, h / 2, 0, 8);
      const fm = lam(seed % 2 ? 0x1f362e : 0x243a31); for (let i = 0; i < 5; i++) sph(tg, h * .25, fm, (hash(seed, i) - .5) * h * .46, h * .92 + hash(seed, i + 9) * h * .25, (hash(seed, i + 4) - .5) * h * .4, 1, .8, 1); g.add(tg);
    }
    [[-39.5, -1.55, 4.6, 1], [-15.9, -1.6, 4.2, 2], [2.2, -1.55, 4.8, 3], [18.2, -1.6, 4.4, 4], [33.7, -1.6, 4.5, 5], [50.5, -1.5, 5.2, 6]].forEach(t => tree(t[0], t[1], t[2], t[3]));
    [[-51.5, 15.4, 4.5], [-36.5, 15.9, 5.2], [-19.2, 15.5, 4.8], [-2.5, 16, 5], [15.4, 15.5, 4.8], [35.6, 15.9, 5.4], [51.4, 15.4, 4.6]].forEach((t, i) => tree(t[0], t[1], t[2], i + 20));

    // 融合版 3D 城区在下方辅助函数与样式表初始化完成后调用 buildFusionCity()

    // 街道家具：长椅、路灯、垃圾桶、路牌、出租车
    function bench(x, z, ry) {
      const bg = new THREE.Group(); bg.position.set(x, 0, z); bg.rotation.y = ry || 0;
      for (let i = 0; i < 4; i++) box(bg, 1.8, .07, .13, lam(0x5a4130), 0, .48 + i * .17, -.25 + i * .035);
      for (let i = 0; i < 3; i++) box(bg, 1.8, .06, .14, lam(0x654a36), 0, .44, -.05 + i * .17);
      for (const sx of [-.78, .78]) { box(bg, .08, .48, .08, lam(0x1e262c), sx, .24, .15); box(bg, .08, .9, .08, lam(0x1e262c), sx, .62, -.28); box(bg, .07, .07, .55, lam(0x1e262c), sx, .65, -.02); }
      g.add(bg);
    }
    bench(-17.6, -1.2, 0); bench(25.4, -1.15, 0); bench(-36.9, -1.18, 0); bench(43.5, 15.4, Math.PI);
    // 路灯
    const lampDefs = [[-49.2, 1.2], [-25.0, 1.2], [-3.5, 1.2], [18.4, 1.2], [35.4, 1.2], [51.2, 1.2]];
    lampDefs.forEach((l, i) => {
      const lg = new THREE.Group(); lg.position.set(l[0], 0, l[1]);
      cyl(lg, .075, .11, 5.8, lam(0x394551), 0, 2.9, 0, 8); box(lg, .12, .12, 1.6, lam(0x394551), 0, 5.75, .68); box(lg, .45, .16, .8, lam(0x222d38), 0, 5.72, 1.42); box(lg, .34, .05, .6, bas(0xffe2aa), 0, 5.62, 1.42);
      const sp = glowSprite(0xffc984, 4.8, .55); sp.position.set(0, 5.55, 1.42); lg.add(sp); dyn.glows.push({ sp, base: .55, ph: i * 1.9, size: 4.8 }); g.add(lg);
    });
    [[-35, 2.2], [-5, 2.2], [26, 2.2]].forEach(p => { const pl = new THREE.PointLight(0xffc383, .7, 24, 2); pl.position.set(p[0], 5.2, p[1]); g.add(pl); });
    // 垃圾桶、路牌
    [-18.8, -35.8, 17.2].forEach(x => { const tg = new THREE.Group(); tg.position.set(x, 0, 1.0); cyl(tg, .28, .24, .85, lam(0x293b3f), 0, .43, 0, 10); cyl(tg, .31, .29, .09, lam(0x40585b), 0, .89, 0, 10); g.add(tg); });
    const streetSign = new THREE.Group(); streetSign.position.set(1.5, 0, 1.4); cyl(streetSign, .04, .05, 3.2, lam(0x6a7b86), 0, 1.6, 0, 6);
    const streetPlate = signMesh({ text: '北  街', size: 72, w: 300, h: 92, bg: '#243c4c', color: '#e3eded', border: 'rgba(200,230,235,.6)', mw: 1.55, mh: .47 }); streetPlate.position.set(0, 3.0, .04); streetSign.add(streetPlate); g.add(streetSign);
    // 出租车
    const car = new THREE.Group(); car.position.set(-14.5, .02, 9.6); car.rotation.y = Math.PI / 2;
    box(car, 3.9, .5, 1.72, lam(0x8a7434), 0, .62, 0); box(car, 2.1, .56, 1.54, lam(0x2c3438), -.15, 1.12, 0); box(car, 1.9, .38, 1.58, lam(0x121a20), -.15, 1.1, 0); for (const wx of [-1.35, 1.28]) for (const wz of [-.86, .86]) { const wh = cyl(car, .34, .34, .22, lam(0x0e1114), wx, .35, wz, 16); wh.rotation.x = Math.PI / 2; cyl(car, .17, .17, .24, lam(0x7b858a), wx, .35, wz, 10).rotation.x = Math.PI / 2; }
    box(car, .6, .16, .34, lam(0x323a3d), -.1, 1.48, 0); box(car, .45, .08, .28, bas(0xd7c57b), -.1, 1.59, 0); box(car, .08, .2, 1.5, bas(0xffe7b0), 1.96, .63, 0); box(car, .08, .2, 1.5, bas(0xc75a55), -1.96, .63, 0); g.add(car);

    // ============================================================
    // 融合版 3D 城区：道路、建筑、公园、路灯、车流、行人与可驾驶车辆
    // 所有新片区共享同一张 6000×3000 像素坐标地图（1px=0.04m）
    // ============================================================
    const facadeStyles = {
      brick: { base: '#765d4e', trim: '#332722', win: '#ffd59a', rows: 6, cols: 5, roof: 0x22272d },
      residential: { base: '#887d73', trim: '#3b3531', win: '#ffd8a2', rows: 5, cols: 4, roof: 0x2b2f34 },
      oldhouse: { base: '#554335', trim: '#231a15', win: '#ffd08a', rows: 2, cols: 4, roof: 0x201a18 },
      wood: { base: '#523b2b', trim: '#291d15', win: '#ffc37a', rows: 2, cols: 5, roof: 0x261d18 },
      market: { base: '#664533', trim: '#2b1c15', win: '#ffb36a', rows: 2, cols: 6, roof: 0x2d211d },
      shop: { base: '#6f6960', trim: '#302b27', win: '#ffe0aa', rows: 2, cols: 5, roof: 0x24292d },
      civic: { base: '#88867c', trim: '#44413c', win: '#ffe3ad', rows: 4, cols: 6, roof: 0x2c3034 },
      hospital: { base: '#aab5b3', trim: '#4d5f65', win: '#d4f0ff', rows: 5, cols: 6, roof: 0x313c42 },
      glass: { base: '#294553', trim: '#162a34', win: '#a4dcf0', rows: 9, cols: 6, roof: 0x18262e },
      office: { base: '#364a58', trim: '#182730', win: '#b5dcef', rows: 7, cols: 5, roof: 0x17242c },
      loft: { base: '#6d4d3f', trim: '#2d211b', win: '#ffc38b', rows: 4, cols: 6, roof: 0x292727 },
      industrial: { base: '#535a5b', trim: '#282e30', win: '#a7cdd0', rows: 4, cols: 5, roof: 0x2a3032 },
      warehouse: { base: '#5e574f', trim: '#2d2925', win: '#e6b276', rows: 3, cols: 6, roof: 0x2a2e31 }
    };
    const facadeMatCache = new Map();
    function facadeMaterial(styleName, seedText) {
      const style = facadeStyles[styleName] || facadeStyles.residential;
      let seed = 0; for (const ch of String(seedText)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
      const variant = seed % 3, key = styleName + ':' + variant;
      if (facadeMatCache.has(key)) return facadeMatCache.get(key);
      const r = mulberry(700 + variant * 131 + seed % 911);
      const tex = canvasTex(256, 256, (c, w, h) => {
        const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, style.base); gr.addColorStop(1, '#252a2e'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
        for (let i = 0; i < 80; i++) { c.fillStyle = r() > .5 ? `rgba(255,255,255,${.015 + r() * .04})` : `rgba(0,0,0,${.025 + r() * .06})`; c.fillRect(r() * w, r() * h, 4 + r() * 52, 1 + r() * 3); }
        const corrugated = ['industrial', 'warehouse'].includes(styleName);
        const timber = ['wood', 'oldhouse', 'market', 'loft'].includes(styleName);
        if (corrugated) for (let x = 0; x < w; x += 11) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, 0, 2, h); c.fillStyle = 'rgba(255,255,255,.045)'; c.fillRect(x + 2, 0, 2, h); }
        if (timber) { for (let y = 0; y < h; y += 20) { c.fillStyle = 'rgba(21,14,10,.3)'; c.fillRect(0, y, w, 2); } for (let x = 0; x < w; x += 44) { c.fillStyle = 'rgba(24,16,12,.25)'; c.fillRect(x, 0, 3, h); } }
        const rows = style.rows, cols = style.cols, cw = w / cols, ch = h / rows;
        for (let row = 0; row < rows; row++) {
          c.fillStyle = style.trim; c.fillRect(0, row * ch, w, Math.max(1.5, ch * .045));
          for (let col = 0; col < cols; col++) {
            if (corrugated && (col % 2 === 0 || row > 0)) { if (r() < .35) { c.fillStyle = 'rgba(12,16,18,.36)'; c.fillRect(col * cw + 8, row * ch + 10, cw - 16, 3); } continue; }
            if (styleName === 'glass' || styleName === 'office') {
              const lit = r() < .25;
              c.fillStyle = lit ? style.win : (row % 2 ? 'rgba(44,80,98,.94)' : 'rgba(53,93,112,.94)');
              c.fillRect(col * cw + 2, row * ch + 4, cw - 4, ch - 8);
              c.strokeStyle = 'rgba(170,224,240,.25)'; c.lineWidth = 1; c.strokeRect(col * cw + 2, row * ch + 4, cw - 4, ch - 8);
            } else if (row === rows - 1) {
              c.fillStyle = r() < .62 ? style.win : 'rgba(23,39,50,.92)';
              c.fillRect(col * cw + 3, row * ch + 7, cw - 6, ch - 15);
              c.fillStyle = 'rgba(8,12,15,.58)'; c.fillRect(col * cw + cw / 2 - 1, row * ch + 7, 2, ch - 15);
            } else {
              const lit = r() < .4;
              c.fillStyle = lit ? style.win : 'rgba(20,34,46,.92)';
              c.fillRect(col * cw + 5, row * ch + 6, cw - 10, ch - 11);
              c.fillStyle = 'rgba(8,12,16,.55)'; c.fillRect(col * cw + cw / 2 - 1, row * ch + 6, 2, ch - 11); c.fillRect(col * cw + 5, row * ch + ch * .52, cw - 10, 2);
            }
          }
        }
        if (styleName === 'brick') { c.strokeStyle = 'rgba(30,22,19,.2)'; c.lineWidth = 1; for (let y = 8; y < h; y += 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }
      });
      const mat = new THREE.MeshLambertMaterial({ map: tex, emissive: 0x211a14, emissiveIntensity: .28 });
      facadeMatCache.set(key, mat); return mat;
    }
    function rollCar(mesh,x,y,heading,steer=0) {
      const u=mesh.userData;
      const travel=(x-u.lastX)*Math.cos(heading)+(y-u.lastY)*Math.sin(heading);
      u.lastX=x; u.lastY=y;
      if (Math.abs(travel)<150) u.roll=(u.roll||0)-travel*RW_S/.34;
      for (const hub of u.wheels) hub.rotation.set(0,hub.position.x>0 ? -steer*.37 : 0,u.roll||0);
    }
    function makeCarModel(colorHex, opts) {
      opts = opts || {}; const cg = new THREE.Group(); const len = opts.len || 3.9, wid = opts.wid || 1.72;
      const bodyMat = lam(colorHex), dark = lam(0x10151a), glass = lam(0x1d3442);
      const alloy = lam(0xbac6ca), half = len / 2;
      // Front faces +X. Sloping windscreens meet the inset roof.
      box(cg,len,.48,wid,bodyMat,0,.64,0);
      box(cg,len-.18,.13,wid-.09,bodyMat,0,.92,0);
      box(cg,len-.12,.11,wid-.04,dark,0,.36,0);
      box(cg,len*.39,.43,wid*.85,glass,-.16,1.18,0);
      box(cg,len*.41,.085,wid*.88,bodyMat,-.16,1.42,0);
      for (const side of [-1,1]) {
        box(cg,.55,.09,wid*.85,glass,-.16+side*(len*.195+.13),1.18,0).rotation.z=-side*.87;
        box(cg,.09,.43,.03,dark,-.22,1.18,side*wid*.425);
        box(cg,.18,.11,.16,bodyMat,.7,1.07,side*wid*.53);
        box(cg,.05,.14,.42,bas(0xffedca),half,.78,side*wid*.34);
        box(cg,.05,.15,.47,bas(0xe74635),-half,.78,side*wid*.33);
        box(cg,.06,.15,.7,dark,side*half,.53,0);
        box(cg,.04,.11,.39,alloy,side*(half+.035),.55,0);
      }
      const wheels = [];
      for (const wx of [-len*.31,len*.3]) for (const side of [-1,1]) {
        const hub = new THREE.Group(); cg.add(hub); wheels.push(hub);
        hub.position.set(wx,.34,side*wid*.48);
        cyl(hub,.34,.34,.23,dark,0,0,0,20).rotation.x=Math.PI/2;
        cyl(hub,.215,.215,.025,alloy,0,0,side*.12,16).rotation.x=Math.PI/2;
        for (let i=0;i<3;i++) box(hub,.37,.045,.02,dark,0,0,side*.135).rotation.z=i*Math.PI/3;
      }
      cg.userData.wheels = wheels; cg.userData.bodyMat = bodyMat;
      return cg;
    }
    function addFusionLamp(px, py, ry) {
      const lg = new THREE.Group(); lg.position.set(rwX(px), 0, rwZ(py)); lg.rotation.y = ry || 0;
      cyl(lg, .07, .11, 5.4, lam(0x394551), 0, 2.7, 0, 7);
      box(lg, .11, .11, 1.5, lam(0x394551), 0, 5.35, .62);
      box(lg, .42, .14, .74, lam(0x222d38), 0, 5.31, 1.33); box(lg, .32, .045, .56, bas(0xffe2aa), 0, 5.22, 1.33);
      const sp = glowSprite(0xffcf8a, 5.8, .72); sp.position.set(0, 5.17, 1.33); lg.add(sp);
      dyn.glows.push({ sp, base: .78, ph: dyn.glows.length * 1.37, size: 5.8 });
      // 路面暖色光池：不增加灯光数也能让整条街在夜里亮起来
      if (!dyn.poolTex) dyn.poolTex = canvasTex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.38, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
      if (dyn.poolTex) {
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 7.4), new THREE.MeshBasicMaterial({ map: dyn.poolTex, color: 0xffb76c, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        pool.rotation.x = -Math.PI / 2; pool.position.set(0, .058, .38); pool.renderOrder = 2; lg.add(pool); dyn.lightPools.push({ mat: pool.material, base: .62 });
      }
      // 注意：这里不能新增真实 PointLight。Three.js 会把全场景所有点光源编进同一着色器，
      // 原有 8 盏 + 每根路灯 1 盏会把部分显卡的片元 uniform 上限撑爆，导致整片表世界变黑。
      // 路灯照明全部改用无光照成本的加法混合地面光池 + 灯头光晕（MeshBasicMaterial/Sprite），并配合提亮的月光与半球光。
      g.add(lg);
    }
    function makeNightStall(px, py, accent, seed) {
      const sg = new THREE.Group(); sg.position.set(rwX(px), .02, rwZ(py));
      // 面朝最近的街道（原先固定朝南，北街/文化街的摊位会背对马路面朝墙）
      { let ry2 = 0, roadY = null, gapY = 1e9; for (const rr of D.REAL_ROADS) { if (rr.dir !== 'h') continue; const cy = (rr.y0 + rr.y1) / 2, gp = Math.abs(cy - py); if (gp < gapY) { gapY = gp; roadY = cy; } } if (roadY !== null && roadY < py) ry2 = Math.PI; sg.rotation.y = ry2; }
      box(sg, 2.35, .09, 1.48, lam(accent), 0, 2.38, 0);
      box(sg, .44, .095, 1.5, bas(0xfff0d1), -.82, 2.4, 0); box(sg, .26, .1, 1.5, bas(0xffe2b4), .86, 2.4, 0);
      for (const sx of [-1.05, 1.05]) { cyl(sg, .035, .045, 2.35, lam(0x3b2a21), sx, 1.18, .58, 6); cyl(sg, .03, .04, 2.35, lam(0x3b2a21), sx, 1.18, -.58, 6); }
      box(sg, 2.06, .74, .64, lam(0x5a3b29), 0, .43, 0);
      box(sg, 2.22, .075, .78, lam(0x936640), 0, .86, 0);
      // 摊位上的包子蒸笼、糖炒栗子/水果与暖色小灯
      const steamColors = [0xf2d4a2, 0xf4e4c7, 0xe6a760, 0xdd7b58, 0xa7d0a0, 0xffcf79];
      for (let i = 0; i < 4; i++) { const gx = -.74 + i * .47, col = steamColors[(i + seed) % steamColors.length]; if (i % 2 === 0) { cyl(sg, .18, .2, .16, lam(0xe2c59d), gx, .97, .05, 10); cyl(sg, .2, .2, .035, lam(0x8c603c), gx, 1.075, .05, 10); sph(sg, .075, lam(col), gx, 1.13, .05, 1, .8, 1); } else { box(sg, .25, .12, .26, lam(0x6c4c34), gx, .97, .04); sph(sg, .1, lam(col), gx, 1.06, .04, 1, .9, 1); } }
      box(sg, .92, .38, .05, lam(0x2b201a), 0, 1.78, -.64); for (let i = 0; i < 3; i++) box(sg, .64, .035, .06, bas(i === 0 ? 0xffdf9e : 0xc79a6c), 0, 1.9 - i * .1, -.67);
      const lantern = sph(sg, .085, bas(0xffd68c), 1.02, 1.96, .34, 1, 1, 1); const gl = glowSprite(0xffb765, 3.3, .62); gl.position.set(1.02, 1.96, .34); sg.add(gl);
      const vendor = makePedestrian(accent, 0x262c36, 5000 + seed * 37); vendor.position.set(-.32, 0, -.72); vendor.scale.multiplyScalar(1.02); sg.add(vendor);
      // 招揽客人的小动作由 update 统一驱动；初始隐藏，夜晚出摊时再显示
      sg.visible = false; g.add(sg); return { group: sg, glow: gl, vendor };
    }
    function buildFusionCity() {
      // 1. 地基与片区色块
      floorPlane(g, 260, 140, lam(0x4b5650), rwX(3000), -0.08, rwZ(1500));
      (D.DISTRICTS || []).forEach((d, i) => {
        const w = d.w * RW_S, dep = d.h * RW_S;
        floorPlane(g, w, dep, lam(new THREE.Color(d.color).multiplyScalar(.42).getHex()), rwX(d.x + d.w / 2), -0.066, rwZ(d.y + d.h / 2));
      });
      // 2. 道路：沥青、车道线、人行道与路缘
      const dashItems = [];
      for (const road of D.REAL_ROADS) {
        const x0 = road.x0, x1 = road.x1, y0 = road.y0, y1 = road.y1;
        const cx = rwX((x0 + x1) / 2), cz = rwZ((y0 + y1) / 2), w = (x1 - x0) * RW_S, d = (y1 - y0) * RW_S;
        if (road.dir === 'h') {
          floorPlane(g, w, d, floorMat('asphalt', w, d, 3.2), cx, 0.002, cz);
          floorPlane(g, w, 1.65, floorMat('sidewalk', w, 1.65, 2.2), cx, 0.013, cz - d / 2 - .82);
          floorPlane(g, w, 1.65, floorMat('sidewalk', w, 1.65, 2.2), cx, 0.013, cz + d / 2 + .82);
          box(g, w, .2, .26, lam(0x202930), cx, .02, cz - d / 2 - .03); box(g, w, .2, .26, lam(0x202930), cx, .02, cz + d / 2 + .03);
          for (let px = x0 + 180; px < x1 - 120; px += 260) dashItems.push([rwX(px), .009, rwZ((y0 + y1) / 2), 2.3, .013, .13]);
        } else {
          floorPlane(g, w, d, floorMat('asphalt', w, d, 3.2), cx, 0.002, cz);
          floorPlane(g, 1.65, d, floorMat('sidewalk', 1.65, d, 2.2), cx - w / 2 - .82, 0.013, cz);
          floorPlane(g, 1.65, d, floorMat('sidewalk', 1.65, d, 2.2), cx + w / 2 + .82, 0.013, cz);
          box(g, .26, .2, d, lam(0x202930), cx - w / 2 - .03, .02, cz); box(g, .26, .2, d, lam(0x202930), cx + w / 2 + .03, .02, cz);
          for (let py = y0 + 180; py < y1 - 120; py += 260) dashItems.push([rwX((x0 + x1) / 2), .009, rwZ(py), .13, .013, 2.3]);
        }
      }
      if (dashItems.length) {
        const dashMesh = new THREE.InstancedMesh(boxGeo(1, 1, 1), bas(0xcdbb87, { transparent: true, opacity: .46 }), dashItems.length);
        dashItems.forEach((d, i) => dashMesh.setMatrixAt(i, new THREE.Matrix4().makeScale(d[3], d[4], d[5]).setPosition(d[0], d[1], d[2])));
        g.add(dashMesh);
      }
      // 3. 片区建筑
      const winWarm = new THREE.MeshBasicMaterial({ color: 0xffcf83, transparent: true, opacity: 0, depthWrite: false });
      const winCool = new THREE.MeshBasicMaterial({ color: 0xc5e0ff, transparent: true, opacity: 0, depthWrite: false });
      dyn.windowMats = [{ mat: winWarm, base: .82, speed: 1.0 }, { mat: winCool, base: .58, speed: .65 }];
    const glassDayMat = lam(0x1b2836);
    function styleHex(v) { return typeof v === 'string' && v.charCodeAt(0) === 35 ? parseInt(v.slice(1), 16) : (Number(v) || 0x3a3f45); }
    // 每栋楼的临街面：与最近道路相邻的那一侧（门牌交互面 y1 恒定在内）
    function streetFacesOf(b) {
      const f = [];
      // 老城核心街（出租屋一排）不在 REAL_ROADS 里，但视觉上是一条街：补进临街判定
      const faceRoads = D.REAL_ROADS.concat([{ dir: 'h', x0: 0, x1: 2600, y0: 350, y1: 806 }]);
      for (const r of faceRoads) {
        if (r.dir === 'h') {
          if (b.x1 < r.x0 - 60 || b.x0 > r.x1 + 60) continue; // 必须与道路横向重叠
          if (b.y0 >= r.y1 && b.y0 - r.y1 <= 130) f.push('n');
          if (r.y0 >= b.y1 && r.y0 - b.y1 <= 130) f.push('s');
        } else {
          if (b.y1 < r.y0 - 60 || b.y0 > r.y1 + 60) continue; // 必须与道路纵向重叠
          if (b.x0 >= r.x1 && b.x0 - r.x1 <= 130) f.push('w');
          if (r.x0 >= b.x1 && r.x0 - b.x1 <= 130) f.push('e');
        }
      }
      if (!f.includes('s')) f.push('s');
      return [...new Set(f)];
    }
    // BUILD 4.8 立面精装：与出租屋那排同级的 3D 窗框/玻璃/亮窗、店招雨棚、门头、空调外机、落水管、阳台、竖招与临街侧招牌
    function dressStreetFace(b, style, face) {
      const h = b.height, horizontal = face === 'n' || face === 's';
      const out = (face === 's' || face === 'e') ? 1 : -1;
      const u0 = horizontal ? b.x0 : b.y0, u1 = horizontal ? b.x1 : b.y1, spanPx = u1 - u0, spanM = spanPx * RW_S;
      const plane = horizontal ? (face === 's' ? b.y1 : b.y0) : (face === 'e' ? b.x1 : b.x0);
      const ry = face === 's' ? 0 : face === 'n' ? Math.PI : face === 'e' ? Math.PI / 2 : -Math.PI / 2;
      const seedN = Math.abs((b.x0 * 13 + b.y0 * 7 + face.charCodeAt(0) * 31) | 0);
      const R2 = mulberry(seedN + 991);
      const P = (u, y, o) => horizontal ? [rwX(u), y, rwZ(plane) + out * o * RW_S] : [rwX(plane) + out * o * RW_S, y, rwZ(u)];
      const put = (uw, uh, ud, mat, u, y, o) => { const p = P(u, y, o); return box(g, horizontal ? uw : ud, uh, horizontal ? ud : uw, mat, p[0], p[1], p[2]); };
      const uMid = (u0 + u1) / 2, frameMat = lam(styleHex(style.trim));
      // 1) 勒脚
      put(spanM, .5, .18, lam(0x24272c), uMid, .25, 3).userData.facade = 'base';
      // 2) 与贴图窗格对齐的 3D 窗框 + 玻璃 + 夜里亮窗（底层留给门头店招）
      const rows = style.rows, cols = style.cols, cellU = spanPx / cols, cellH = h / rows;
      const cells = [];
      for (let r = 0; r < rows - 1; r++) {
        const y = h - (r + .5) * cellH;
        if (y < 3.0 || y > h - .6) continue;
        for (let c = 0; c < cols; c++) cells.push([u0 + (c + .5) * cellU, y]);
      }
      const step = Math.max(1, Math.ceil(cells.length / 18)); // 每面最多精修 18 樘窗，低层楼全量覆盖
      for (let i = 0; i < cells.length; i += step) {
        const u = cells[i][0], y = cells[i][1];
        if (face === 's' && Math.abs(u - uMid) < spanPx * .3 && y < 5.4) continue;
        const winW = Math.max(.7, Math.min(1.6, cellU * RW_S * .62)), winH = Math.max(.55, Math.min(1.5, cellH * .5));
        put(winW + .26, winH + .26, .1, frameMat, u, y, 2).userData.facade = 'frame';
        put(winW, winH, .05, glassDayMat, u, y, 4).userData.facade = 'glass';
        const hv = hash(seedN + Math.round(u) * 7 + Math.round(y) * 13, 3);
        if (hv < .65) put(winW, winH, .03, hv < .38 ? winWarm : winCool, u, y, 5.5).userData.facade = 'lit';
        put(winW + .36, .1, .17, frameMat, u, y - winH / 2 - .17, 3).userData.facade = 'sill';
      }
      const shopStyles = ['market', 'shop', 'wood', 'loft', 'garage'];
      const doorU = (b.x0 + b.x1) / 2 + (((b.x0 + b.x1) % 5) - 2) * .4;
      const hasDoorHere = face === 's' && b.door;
      // 3) 商业样式：展示橱窗 + 雨棚（避开正门）
      if (shopStyles.includes(b.style)) {
        const su = hasDoorHere ? u0 + spanPx * .74 : (face !== 's' ? u0 + spanPx * .72 : uMid);
        const dispW = Math.min(spanM * .34, 3.4);
        put(dispW + .3, 2.3, .12, frameMat, su, 1.5, 3).userData.facade = 'frame';
        put(dispW, 2.0, .06, glassDayMat, su, 1.5, 5).userData.facade = 'glass';
        put(dispW, 2.0, .03, winWarm, su, 1.5, 6.5).userData.facade = 'lit';
        const aw = put(dispW + .5, .14, 1.0, lam(styleHex(style.base)), su, 2.9, 12); aw.userData.facade = 'awning';
        aw.rotation[horizontal ? 'x' : 'z'] = out * .2;
        for (const sOff of [-dispW * .4, dispW * .4]) { const br = put(.07, .07, .9, lam(0x3a3028), su + sOff, 2.62, 10); br.rotation[horizontal ? 'x' : 'z'] = out * .5; }
      }
      // 4) 门头加深 / 临街面装饰门
      if (hasDoorHere) {
        put(.18, 2.6, .3, frameMat, doorU - 1.42, 1.3, 5); put(.18, 2.6, .3, frameMat, doorU + 1.42, 1.3, 5);
        put(3.4, .16, .9, lam(0x565b61), doorU, .08, 14);
        put(.2, .28, .2, bas(0xffd9a0), doorU + 1.75, 2.75, 5).userData.facade = 'lamp';
        const gp = P(doorU + 1.75, 2.75, 8); const lsp = glowSprite(0xffcf8a, 1.5, .5); lsp.position.set(gp[0], gp[1], gp[2]); g.add(lsp); dyn.glows.push({ sp: lsp, base: .5, ph: R2() * 6.28, size: 1.5 });
        put(.5, .3, .06, lam(0x8b929a), doorU - 1.75, 2.1, 4);
      }
      // 5) 空调外机（玻璃/写字楼除外）
      if (!['glass', 'office'].includes(b.style) && spanPx > 240) {
        for (let i = 0; i < (spanPx > 360 ? 2 : 1); i++) {
          let au = u0 + spanPx * (.2 + R2() * .58);
          const ay = 4.2 + Math.floor(R2() * Math.max(1, Math.floor((h - 5) / 3.4))) * 3.4;
          if (ay > h - 1.4) continue;
          if (Math.abs(au - uMid) < spanPx * .32 && ay < 5.4) au = u0 + spanPx * (.08 + R2() * .1); // 避开招牌/门头
          put(.95, .55, .34, lam(0x9aa3a8), au, ay, 8).userData.facade = 'ac';
          put(.8, .1, .36, lam(0x3d444a), au, ay - .16, 9);
        }
      }
      // 6) 落水管
      const pu = u0 + (R2() < .5 ? 14 : spanPx - 14), pp = P(pu, (h - .6) / 2, 5);
      cyl(g, .07, .07, h - .6, lam(0x3d454d), pp[0], pp[1], pp[2], 6).userData.facade = 'pipe';
      // 7) 阳台（住宅/砖木/loft）
      if (['brick', 'residential', 'oldhouse', 'wood', 'loft'].includes(b.style) && h > 6) {
        const bRows = [];
        for (let r = 1; r < rows - 1; r++) { const y = h - (r + .5) * cellH; if (y > 4.2 && y < h - 2) bRows.push(y); }
        bRows.slice(0, 2).forEach((y, i) => {
          const bu = u0 + spanPx * (i ? .68 : .3), by = y - cellH * .3;
          put(1.9, .12, .8, lam(0x4a4f55), bu, by, 11).userData.facade = 'balcony';
          put(1.9, .55, .07, lam(0x3a3f45), bu, by + .33, 19);
          put(.07, .55, .8, lam(0x3a3f45), bu - .92, by + .33, 11);
          put(.07, .55, .8, lam(0x3a3f45), bu + .92, by + .33, 11);
        });
      }
      // 8) 竖向店招（商铺约一半概率）
      if (shopStyles.includes(b.style) && R2() < .5) {
        const bu = u0 + spanPx * (.2 + R2() * .6), bp = P(bu, 3.6, 15);
        box(g, horizontal ? .14 : .8, 1.5, horizontal ? .8 : .14, lam(styleHex(style.base)), bp[0], bp[1], bp[2]).userData.facade = 'blade';
        const bsp = glowSprite(0xffb46a, 1.6, .4); bsp.position.set(bp[0], bp[1], bp[2]); g.add(bsp); dyn.glows.push({ sp: bsp, base: .4, ph: R2() * 6.28, size: 1.6 });
      }
      // 9) 临街侧招牌（s 面主招由主循环绘制）
      if (face !== 's') {
        const sw = Math.min(spanM * .6, 8.5), sh = Math.max(.5, sw * .13);
        const sText = b.name.length > 10 ? 44 : b.name.length > 7 ? 52 : 60;
        const sgn = signBoard(b.name, 0, 0, 0, sw, sh, { w: 720, h: 96, bg: b.style === 'glass' || b.style === 'office' ? 'rgba(7,22,32,.95)' : b.style === 'hospital' ? 'rgba(12,36,48,.95)' : 'rgba(10,10,12,.94)', border: b.style === 'glass' || b.style === 'office' ? 'rgba(120,210,235,.65)' : 'rgba(223,181,115,.55)', lines: [{ text: b.name, size: sText, color: b.style === 'glass' || b.style === 'office' || b.style === 'hospital' ? '#d5edf4' : '#f0ddbd', glow: true }] });
        const sp2 = P(uMid, Math.max(3.3, Math.min(4.6, h - .9)), 6);
        sgn.position.set(sp2[0], sp2[1], sp2[2]); sgn.rotation.y = ry; sgn.userData.facade = 'sign';
      }
    }
      for (const b of D.REAL_BUILDINGS) {
        const cx = rwX((b.x0 + b.x1) / 2), cz = rwZ((b.y0 + b.y1) / 2), w = (b.x1 - b.x0) * RW_S, d = (b.y1 - b.y0) * RW_S, h = b.height, frontZ = rwZ(b.y1) + .02;
        const style = facadeStyles[b.style] || facadeStyles.residential;
        if (b.style === 'canopy') {
          // 公交总站：顶棚、立柱、站牌与候车椅
          for (const sx of [-w * .4, 0, w * .4]) for (const sz of [-d * .32, d * .32]) cyl(g, .09, .11, h, lam(0x3a444a), cx + sx, h / 2, cz + sz, 7);
          box(g, w + .8, .28, d + 1.2, lam(0x303b43), cx, h + .12, cz);
          box(g, w + .5, .08, d + .9, bas(0xc5d8dd, { transparent: true, opacity: .35 }), cx, h + .32, cz);
          box(g, w * .7, .85, .12, lam(0x1f2b34), cx, 2.2, frontZ + .2); signBoard('城郊公交总站', cx, 2.22, frontZ + .28, Math.min(6, w * .6), .52, { w: 520, h: 80, bg: 'rgba(8,18,26,.94)', border: 'rgba(155,205,218,.55)', lines: [{ text: '城郊公交总站', size: 55, color: '#cde7ef' }] });
          for (const sx of [-w * .26, 0, w * .26]) bench(cx + sx, cz + d * .12, 0);
          continue;
        }
        const mat = facadeMaterial(b.style, b.id);
        const shell = new THREE.Mesh(boxGeo(w, h, d), mat); shell.position.set(cx, h / 2, cz); g.add(shell);
        box(g, w + .55, .32, d + .55, lam(style.roof), cx, h + .16, cz);
        if (h > 7) {
          box(g, w * .3, 1.0, d * .26, lam(0x2b3035), cx - w * .2, h + .8, cz + d * .08);
          box(g, w * .2, .65, d * .2, lam(0x394146), cx + w * .25, h + .65, cz - d * .1);
          if (b.style === 'glass' || b.style === 'office') {
            const beacon = glowSprite(0xe6665a, 1.8, .65); beacon.position.set(cx, h + 2.2, cz); g.add(beacon);
            cyl(g, .05, .05, h * .13, lam(0x273238), cx, h + 1.45, cz, 6);
          }
        }
        for (let by = 3.3; by < h - .8; by += 3.3) box(g, w + .14, .12, d + .14, lam(0x293136), cx, by, cz);
        if (b.door) {
          const dx = cx + (((b.x0 + b.x1) % 5) - 2) * .4;
          box(g, 2.5, 2.75, .14, lam(0x171d22), dx, 1.4, frontZ + .02);
          box(g, 2.1, 2.5, .09, lam(b.style === 'hospital' ? 0x345463 : b.style === 'market' ? 0x553524 : 0x2f2722), dx, 1.28, frontZ + .09);
          box(g, .08, 1.8, .06, bas(0x9ab7c1), dx + .25, 1.35, frontZ + .15);
          box(g, 3.1, .14, 1.35, lam(b.style === 'market' ? 0x7d3430 : b.style === 'hospital' ? 0x3b6e83 : 0x2e373d), dx, 2.95, frontZ + .58);
          if (b.style === 'garage') for (const gx of [-w * .24, w * .24]) { box(g, 3.8, 2.9, .16, lam(0x1c2328), cx + gx, 1.46, frontZ + .02); for (let k = 0; k < 5; k++) box(g, 3.6, .06, .05, lam(0x444f55), cx + gx, .45 + k * .55, frontZ + .12); }
          if (b.style === 'loft' || b.style === 'market') for (let k = 0; k < 4; k++) { const lx = cx - w * .28 + k * w * .19; const ls = sph(g, .16, bas(0xff8f59), lx, 2.6, frontZ + .75, 1.15, .9, 1); const lsp = glowSprite(0xff8f59, 1.2, .28); lsp.position.set(lx, 2.6, frontZ + .8); g.add(lsp); }
        }
        const signY = Math.max(3.3, Math.min(4.6, h - .9));
        const sw = Math.min(w * .58, 8.8), sh = sw * .14;
        const sText = b.name.length > 10 ? 44 : b.name.length > 7 ? 52 : 60;
        signBoard(b.name, cx, signY, frontZ + .18, sw, Math.max(.52, sh), { w: 720, h: 96, bg: b.style === 'glass' || b.style === 'office' ? 'rgba(7,22,32,.95)' : b.style === 'hospital' ? 'rgba(12,36,48,.95)' : 'rgba(10,10,12,.94)', border: b.style === 'glass' || b.style === 'office' ? 'rgba(120,210,235,.65)' : 'rgba(223,181,115,.55)', lines: [{ text: b.name, size: sText, color: b.style === 'glass' || b.style === 'office' || b.style === 'hospital' ? '#d5edf4' : '#f0ddbd', glow: true }] });
        if (b.glow) { const sp = glowSprite(b.glow, h > 14 ? 6.5 : 3.2, .25); sp.position.set(cx, Math.min(h * .55, 6.5), frontZ + .65); g.add(sp); }
        if (b.style === 'hospital') { box(g, 1.1, .28, .1, bas(0xe55e55), cx + w * .25, h - 1.1, frontZ + .08); box(g, .3, 1.0, .1, bas(0xe55e55), cx + w * .25, h - 1.1, frontZ + .08); }
        if (b.style === 'warehouse' && h > 10) { // 旧厂房烟囱与爬梯
          cyl(g, .34, .52, h * .75, lam(0x4b4742), cx + w * .32, h + h * .3, cz - d * .2, 10);
          const smoke = glowSprite(0x7b7f7c, 2.6, .12); smoke.position.set(cx + w * .32, h + h * .72, cz - d * .2); g.add(smoke);
          for (let k = 0; k < 6; k++) box(g, .34, .05, .12, lam(0x1c2124), cx - w * .36, 1 + k * .8, frontZ + .07);
        }
        for (const face of streetFacesOf(b)) dressStreetFace(b, style, face);
      }
      // 4. 邻里公园、广场与景观
      floorPlane(g, 20.8, 16, lam(0x3a5942), rwX(1040), 0.004, rwZ(1740));
      const pond = new THREE.Mesh(new THREE.CircleGeometry(2.48, 28), new THREE.MeshPhongMaterial({ color: 0x254b58, specular: 0xa8d6e0, shininess: 120, transparent: true, opacity: .8 }));
      pond.rotation.x = -Math.PI / 2; pond.position.set(rwX(1040), .022, rwZ(1740)); g.add(pond);
      cyl(g, .16, .24, .8, lam(0x6a716d), rwX(1040), .4, rwZ(1740), 10); cyl(g, .48, .56, .14, lam(0x6e7976), rwX(1040), .1, rwZ(1740), 12);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; sph(g, .2 + (i % 3) * .06, lam(i % 2 ? 0x5c6460 : 0x6f7772), rwX(1040 + Math.cos(a) * 96), .12, rwZ(1740 + Math.sin(a) * 70), 1.3, .6, 1); }
      bench(rwX(955), rwZ(1650), 0); bench(rwX(1135), rwZ(1650), 0); bench(rwX(885), rwZ(1760), Math.PI / 2); bench(rwX(1210), rwZ(1790), -Math.PI / 2);
      // 小片绿地
      [[320,2620,56,24],[600,1540,32,16],[2650,1510,22,26],[4200,1250,26,22],[4200,2000,15,14]].forEach(p => floorPlane(g, p[2] * RW_S, p[3] * RW_S, lam(0x3c5642), rwX(p[0]), .005, rwZ(p[1])));
      // 5. 新城区树木
      const cityTrees = [[760,1540,5.2,11],[1330,1540,4.8,12],[790,1940,4.6,13],[1335,1930,5,14],[1685,815,4.4,15],[2640,1530,4.5,17],[2700,1940,4.8,18],[3030,790,4.6,19],[3895,805,4.4,20],[4220,2010,4.6,22],[5420,2010,5.1,24],[1850,2660,5.2,26],[1360,2650,4.8,27],[2490,2650,5,28]];
      cityTrees.forEach(t => tree(rwX(t[0]), rwZ(t[1]), t[2], t[3]));
      // 全城路灯：每条主路两侧交错布置，老城北街与商业街也全部点亮；18 盏真实点光源 + 全部灯杆暖色光池
      const lampDefs = [];
      [[420, 0], [1420, 0], [2420, 0], [3420, 0], [4420, 0], [5520, 0]].forEach(([x, ry]) => lampDefs.push([x, 410, ry]));
      [[920, 0], [1920, 0], [2920, 0], [3920, 0], [4920, 0], [5780, 0]].forEach(([x, ry]) => lampDefs.push([x, 790, Math.PI]));
      [[360, 0], [1320, 0], [2280, 0], [3240, 0], [4200, 0], [5160, 0], [5820, 0]].forEach(([x, ry]) => lampDefs.push([x, 1268, ry]));
      [[760, 0], [1720, 0], [2680, 0], [3640, 0], [4600, 0], [5560, 0]].forEach(([x, ry]) => lampDefs.push([x, 1532, Math.PI]));
      [[360, 0], [1360, 0], [2360, 0], [3360, 0], [4360, 0], [5360, 0]].forEach(([x, ry]) => lampDefs.push([x, 1948, ry]));
      [[900, 0], [1900, 0], [2900, 0], [3900, 0], [4900, 0], [5720, 0]].forEach(([x, ry]) => lampDefs.push([x, 2232, Math.PI]));
      [[3240, 0], [4260, 0], [5280, 0]].forEach(([x, ry]) => lampDefs.push([x, 2498, ry]));
      [[3740, 0], [4760, 0], [5780, 0]].forEach(([x, ry]) => lampDefs.push([x, 2842, Math.PI]));
      [[1378, 900, Math.PI / 2], [1378, 1780, Math.PI / 2], [1378, 2640, Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[1662, 1260, -Math.PI / 2], [1662, 2180, -Math.PI / 2], [1662, 2910, -Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[2718, 900, Math.PI / 2], [2718, 1780, Math.PI / 2], [2718, 2640, Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[3022, 1260, -Math.PI / 2], [3022, 2180, -Math.PI / 2], [3022, 2910, -Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[3898, 900, Math.PI / 2], [3898, 1780, Math.PI / 2], [3898, 2560, Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[4222, 1260, -Math.PI / 2], [4222, 2180, -Math.PI / 2], [4222, 2910, -Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[5018, 900, Math.PI / 2], [5018, 1780, Math.PI / 2], [5018, 2640, Math.PI / 2]].forEach(p => lampDefs.push(p));
      [[5362, 1260, -Math.PI / 2], [5362, 2180, -Math.PI / 2], [5362, 2910, -Math.PI / 2]].forEach(p => lampDefs.push(p));
      lampDefs.forEach(p => addFusionLamp(p[0], p[1], p[2]));
      // 6. 原点位不同风味的街道细节
      // 车行停车位
      for (let i = 0; i < 6; i++) box(g, .12, .012, 2.5, bas(0xd2cbb7, { transparent: true, opacity: .4 }), rwX(4790 + i * 36), .02, rwZ(1860));
      // 夜间摊市：老城北街 / 古玩市场街 / 文化中心街 / 夜宵街 / 公交总站，带摊主、货品与暖灯；按时间出摊、收摊
      const stallDefs = [
        [360, 802, 0xff8a5c], [470, 802, 0xffc36b], [590, 802, 0xe76f51], [710, 802, 0x74c0a0],
        [3080, 1264, 0xff9d63], [3170, 1264, 0xffd286], [3260, 1264, 0xe7795b], [3350, 1264, 0x9fd7c2], [3440, 1264, 0xffb568],
        [1880, 2240, 0xff9866], [2030, 2240, 0xffd082], [2180, 2240, 0xe77e6b], [2330, 2240, 0x9bd1c1],
        [3620, 1534, 0xff7f56], [3740, 1534, 0xffcc7a], [3830, 1534, 0x9bd9c2],
        [5480, 2842, 0xffb362], [5640, 2842, 0xffd186]
      ];
      stallDefs.forEach((p, i) => { const st = makeNightStall(p[0], p[1], p[2], i); dyn.nightStalls.push({ ...st, need: .04 + (i / Math.max(1, stallDefs.length - 1)) * .82, ph: i * 1.7 }); });
      // 公交站旁候车椅与路牌（已在 canopy 中放椅）
      // 7. 3D 车流与行人（本地动态；驾车碰撞读取同一组位置）
      const trafficColors = [0xb3483d, 0x4d7081, 0xc49b55, 0x637b69, 0x8d737a, 0xc9c1ae, 0x99624b, 0x486b7a];
      const traffic = [], peds = [];
      let carSeq = 0, pedSeq = 0;
      for (const road of D.REAL_ROADS) {
        const count = road.trafficCount || 1;
        for (let i = 0; i < count; i++) {
          const laneIdx = i % 2, dir = laneIdx === 0 ? 1 : -1;
          const off = road.dir === 'h' ? (laneIdx === 0 ? Math.abs(road.lanes[0]) : -Math.abs(road.lanes[1])) : (laneIdx === 0 ? -Math.abs(road.lanes[0]) : Math.abs(road.lanes[1]));
          const mesh = makeCarModel(trafficColors[carSeq % trafficColors.length]);
          g.add(mesh);
          traffic.push({ mesh, road, axis: road.dir, laneOffset: off, dir, speed: (road.trafficSpeed || 300) * (.82 + .08 * (carSeq % 4)), phase: (carSeq * 317 + 140) % 9000, x: 0, y: 0, length: 98, width: 43, wheelSpin: 0 }); carSeq++;
        }
        for (const side of [-1, 1]) {
          const color = [0x8b5d52, 0x4a6572, 0x7b7259, 0x806272, 0x5d7b6d, 0x9a8976][pedSeq % 6];
          const pants = [0x262d36, 0x30323a, 0x403a35, 0x2c3e45][pedSeq % 4];
          const mesh = makePedestrian(color, pants, pedSeq); g.add(mesh);
          peds.push({ mesh, road, axis: road.dir, side, speed: (44 + (pedSeq * 7) % 30) * (mesh.userData.walkFactor || 1), phase: (pedSeq * 191 + 80) % 2800, x: 0, y: 0, dirSign: 1, phaseAge: pedSeq * 1.3, needBase: (pedSeq % 10) / 10 * .55 }); pedSeq++;
        }
      }
      // 夜间逛街人群：晚市热闹时段出现，22:00 后按热度逐渐散场；白天隐藏
      const nightRoadIds = ['north', 'neighborAve', 'cultureAve', 'countryAve', 'neighborAve', 'north', 'cultureAve', 'countryRing', 'countryAve', 'neighborAve'];
      const nightClothes = [0xd77b5c, 0xe7b266, 0x82b8ad, 0xb7829c, 0x6e9dc2, 0xd2c29b, 0xc66f70, 0x89a875];
      for (let i = 0; i < 22; i++) {
        const rid = nightRoadIds[i % nightRoadIds.length], road = D.REAL_ROADS.find(r => r.id === rid); if (!road) continue;
        const mesh = makePedestrian(nightClothes[i % nightClothes.length], [0x242b37, 0x33323c, 0x3a302b][i % 3], i + 1007); mesh.visible = false; g.add(mesh);
        const nd = .03 + (i / 21) * .86, tgt = rid === 'north' ? (rid === 'north' && i % 2 ? 1200 : 360) : rid === 'neighborAve' ? 3100 : rid === 'cultureAve' ? 2000 : rid === 'countryAve' ? 1300 : 4400;
        peds.push({ mesh, road, axis: road.dir, side: i % 2 ? 1 : -1, speed: (36 + (i * 9) % 34) * (mesh.userData.walkFactor || 1), phase: tgt + i * 47, x: 0, y: 0, dirSign: 1, phaseAge: i * 0.9, nightOnly: true, need: nd });
      }
      // 8. 玩家车辆模型（未驾车时停放在北街；驾车时由 runtime.drive 驱动）
      const playerCars = [];
      [['commuter', 0xb79a68], ['safe', 0x3f5e68], ['performance', 0xb3483d]].forEach(([id, color]) => {
        const mesh = makeCarModel(color, { len: id === 'performance' ? 4.15 : 3.9, wid: id === 'performance' ? 1.82 : 1.72 });
        mesh.visible = false; g.add(mesh); playerCars.push({ id, mesh });
      });
      // 9. 出租车：黄色车身 + 车顶灯牌 + 黑白腰线；位置/朝向由 runtime.taxi（手机叫车模块）驱动，在道路上真实行驶
      const taxiMesh = makeCarModel(0xf0bd3f, { len: 4.08, wid: 1.8 });
      box(taxiMesh, .68, .17, .34, bas(0xfff0ad), 0, 1.57, 0); box(taxiMesh, .48, .09, .25, lam(0x1b2024), 0, 1.62, 0);
      box(taxiMesh, 2.5, .11, 1.83, lam(0x24282b), 0, .57, 0); box(taxiMesh, .2, .24, .74, lam(0xe7e2d0), -.2, 1.45, 0);
      const taxiGlow = glowSprite(0xffdf8a, 1.25, .38); taxiGlow.position.set(0, 1.66, 0); taxiMesh.add(taxiGlow);
      taxiMesh.visible = false; g.add(taxiMesh);
      dyn.city = { traffic, peds, playerCars, taxiMesh, pond, cityTrees };
      dyn.dynamicDirty = false;
    }
    // 构建五片区 3D 城区（此处 facadeStyles / 辅助函数均已初始化）
    buildFusionCity();
    // 长椅、树下暖灯
    [[-36.9, .5], [25.4, .5]].forEach(p => { const pl = new THREE.PointLight(0xffb87a, .45, 8, 2); pl.position.set(p[0], 2.4, p[1]); g.add(pl); });

    // ---------- NPC ----------
    function addNpc(type, sx, sz, ry, scale) {
      const npc = makePerson(type); npc.position.set(rwX(sx), .02, rwZ(sz)); npc.rotation.y = ry === undefined ? 0 : ry; if (scale) npc.scale.multiplyScalar(scale); g.add(npc); dyn.npcs[type] = { group: npc, x: sx, z: sz, baseY: .02, phase: hash(sx, sz) * 6.28 }; return npc;
    }
    addNpc('lixue', 790, 435, 0.12); addNpc('huangying', 1165, 435, -0.1); addNpc('jiangyi', 1545, 435, 0.05); addNpc('wei', 1910, 435, 0.06); addNpc('changshou', 2065, 468, -0.15);
    // 都市人物资料卡标杆 NPC（BUILD 4.7.1）：按用户提供的两张多视图资料卡还原，出生点出门即可见
    const cardMan = makePedestrian(0x2c4066, 0x1d2126, 9001, { preset: 'card_male', gender: 'm', age: 'young', height: 1.77, build: .93, topColor: 0x2c4066, pantsColor: 0x1d2126, shoeColor: 0x141518, hairStyle: 'short', hairColor: 0x15120f, messyHair: true, belt: true, beltColor: 0x17161a, watch: true, openCollar: true, rollSleeves: true, jacket: false, noExtras: true });
    cardMan.position.set(rwX(640), .02, rwZ(498)); cardMan.rotation.y = -.12; g.add(cardMan);
    dyn.npcs.city_man = { group: cardMan, x: 640, z: 498, baseY: .02, phase: 1.7 };
    const cardWoman = makePedestrian(0xe793a8, 0x4a4d55, 9002, { preset: 'card_female', gender: 'f', age: 'young', height: 1.64, build: .87, topColor: 0xe793a8, pantsColor: 0x3a3d45, shoeColor: 0xe9c6cd, sneakers: true, hairStyle: 'bun', hairColor: 0x40291a, bunPins: true, sunglassesHead: true, necklace: true, earrings: true, jacket: true, jacketColor: 0xe793a8, jacketCropped: true, openJacket: true, cropTop: true, flare: true, belt: true, beltColor: 0xe793a8, beltRings: true, noExtras: true });
    cardWoman.position.set(rwX(450), .02, rwZ(498)); cardWoman.rotation.y = .15; g.add(cardWoman);
    dyn.npcs.city_woman = { group: cardWoman, x: 450, z: 498, baseY: .02, phase: 3.9 };
    // 黄赢的光环小灯
    const hyLight = new THREE.PointLight(0xf0cf93, .45, 7, 2); hyLight.position.set(rwX(1165), 2, rwZ(435)); g.add(hyLight);

    // 交互标记 / 回响标记
    dyn.markers = buildInteractMarkers('realworld', g, null);
    dyn.echoes = buildEchoMarkers('realworld', g);

    // 南侧建筑泛光与路灯氛围
    const hemi = new THREE.HemisphereLight(0x8eaed0, 0x2b2024, 0.68); g.add(hemi);
    const amb = new THREE.AmbientLight(0x7f8ca3, .14); g.add(amb);
    const moonLight = new THREE.DirectionalLight(0xffc89b, .38); moonLight.position.set(-30, 42, 22); g.add(moonLight);

    dyn.sky = sky; dyn.lights = { hemi, amb, moon: moonLight };
    function update(state, time, runtime, engine) {
      // —— 表世界完整 24 小时昼夜：00:00–05:00 深夜，05:00–07:00 晨曦，06:00–18:00 太阳运行，17:30–19:30 黄昏，19:30 后夜色 ——
      const mins = (((Number(state.worldMinutes) || 0) % 1440) + 1440) % 1440, hour = mins / 60;
      const angle = (hour - 6) / 12 * Math.PI, sunAlt = Math.sin(angle);
      const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
      const day = smooth(-0.06, 0.26, sunAlt), night = 1 - day;
      const twilight = Math.max(0, 1 - Math.abs(sunAlt) / 0.34) * (1 - day * 0.25);
      // 夜间人气：17:00–18:00 出摊，18:00–22:00 热闹峰值；22:00 后线性收摊/散场，24:00 完全安静
      const nightLife = mins >= 1020 && mins < 1320 ? smooth(1020, 1080, mins) : (mins >= 1320 ? 1 - smooth(1320, 1440, mins) : 0);
      // 注意：mix3 必须是 3 参 (a, b, t)。曾经误写成 4 参 (a, b, c, t) 而调用只传 3 个，
      // t 变成 undefined → 插值全为 NaN → 背景/半球光/雾颜色全 NaN → 整个表世界渲染成黑色（BUILD 4.4 引入的黑屏根因）。
      const lerp = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
      const R = 310, cam0 = engine && engine.camera;
      const sx = (cam0 ? cam0.position.x : 0) + Math.cos(angle) * R * .78, sy = Math.max(-100, sunAlt * R * .62 + 18), sz = (cam0 ? cam0.position.z : 0) - R * .4;
      const mx = (cam0 ? cam0.position.x : 0) - Math.cos(angle) * R * .72, my = Math.max(12, -sunAlt * R * .58 + 20), mz = (cam0 ? cam0.position.z : 0) - R * .36;
      const sunVis = Math.max(0, Math.min(1, (sunAlt + .07) * 7)), moonVis = Math.max(0, Math.min(1, (-sunAlt - .04) * 6));
      if (dyn.sunGroup) { dyn.sunGroup.visible = sunVis > .015; dyn.sunGroup.position.set(sx, sy, sz); dyn.sunGroup.children.forEach(sp => { sp.material.opacity = (sp.userData.baseOpacity == null ? 1 : sp.userData.baseOpacity) * sunVis; }); dyn.sunGroup.children.forEach((sp, i) => { if (i === 0) sp.material.color.setHex(day > .45 ? 0xffefb8 : 0xffb36d); }); }
      if (dyn.moonGroup) { dyn.moonGroup.visible = moonVis > .015; dyn.moonGroup.position.set(mx, my, mz); dyn.moonGroup.children.forEach(sp => { sp.material.opacity = (sp.userData.baseOpacity == null ? 1 : sp.userData.baseOpacity) * moonVis; }); }
      const skyMul = .68 + day * .3 + twilight * .08;
      if (sky.material) sky.material.color.setRGB(skyMul * (1 + twilight * .14), skyMul * (1 + twilight * .04), skyMul * (1 - twilight * .06));
      if (dyn.daySky) { const op = smooth(-.02, .3, sunAlt); dyn.daySky.material.opacity = op * .96; dyn.daySky.visible = op > .008; }
      const hemiCol = mix3([130, 160, 214], [216, 236, 255], day).map((v, i) => lerp(v, [255, 214, 185][i], twilight * .35));
      hemi.intensity = .43 + day * .79 + twilight * .16; hemi.color.setRGB(hemiCol[0] / 255, hemiCol[1] / 255, hemiCol[2] / 255);
      amb.intensity = .16 + day * .2 + twilight * .04;
      if (day > .04) {
        moonLight.position.set(sx, Math.max(4, sy), sz); moonLight.intensity = .45 + day * 1.02; moonLight.color.setRGB(1, lerp(.72, .96, day), lerp(.52, .88, day));
      } else {
        moonLight.position.set(mx, Math.max(8, my), mz); moonLight.intensity = .58 + moonVis * .55; moonLight.color.setHex(0xc6dcff);
      }
      if (engine && engine.scene) {
        const bg = mix3([21, 33, 58], [118, 164, 205], day).map((v, i) => lerp(v, [108, 77, 90][i], twilight * .52));
        const fc = mix3([29, 44, 70], [164, 194, 216], day).map((v, i) => lerp(v, [122, 91, 102][i], twilight * .52));
        if (engine.scene.background && engine.scene.background.setRGB) engine.scene.background.setRGB(bg[0] / 255, bg[1] / 255, bg[2] / 255);
        if (engine.scene.fog) { engine.scene.fog.color.setRGB(fc[0] / 255, fc[1] / 255, fc[2] / 255); engine.scene.fog.density = lerp(.0078, .0030, day) + twilight * .0004; }
      }
      const lampLevel = Math.min(1.16, .14 + night * 1.02 + twilight * .2);
      // LED 屏呼吸 / 片场灯闪烁 / 路灯呼吸
      if (dyn.ledMat) dyn.ledMat.color.setScalar(.9 + .1 * Math.sin(time * 2.3));
      if (dyn.ledGlow) dyn.ledGlow.material.opacity = .22 + .07 * Math.sin(time * 2.1);
      if (dyn.holo) { dyn.holo.rotation.y = time * .6; dyn.holo.position.y = 2.05 + Math.sin(time * 1.2) * .1; }
      if (dyn.holoRing) { dyn.holoRing.rotation.z = time * .9; }
      dyn.filmGlows.forEach(f => { const p = .78 + .22 * Math.sin(time * 2.2 + f.ph); f.sp.material.opacity = f.base * p * (.45 + night * .55); f.disc.material.color.setScalar(.82 + .18 * p); });
      dyn.glows.forEach(l => { const p = .85 + .15 * Math.sin(time * 1.7 + l.ph); l.sp.material.opacity = l.base * p * lampLevel; l.sp.scale.set(l.size * (1 + .05 * Math.sin(time * 2 + l.ph)), l.size, 1); });
      // 路灯地面光池 / 真实点光源 / 建筑窗灯 / 夜间摊市与摊主
      if (dyn.lightPools) dyn.lightPools.forEach((p, i) => { p.mat.opacity = p.base * lampLevel * (.9 + .1 * Math.sin(time * 1.4 + i * 1.3)); });
      if (dyn.streetLights) dyn.streetLights.forEach(s => { s.pl.intensity = s.base * lampLevel * (.93 + .07 * Math.sin(time * 2.1 + s.ph)); });
      if (dyn.windowMats) dyn.windowMats.forEach(w => { w.mat.opacity = Math.max(0, Math.min(1, (night * .9 + twilight * .3) * w.base * (w.speed === 1 ? (.95 + .05 * Math.sin(time * .8)) : 1))); });
      if (dyn.nightStalls) dyn.nightStalls.forEach(st => { const vis = nightLife > st.need; st.group.visible = vis; if (vis) { const k = Math.min(1, nightLife * 1.3); st.group.scale.setScalar(.86 + .14 * k); if (st.glow) st.glow.material.opacity = .62 * k * (.9 + .1 * Math.sin(time * 2.3 + st.ph)); if (st.vendor) { st.vendor.position.x = -.32 + Math.sin(time * 1.8 + st.ph) * .035; const va = st.vendor.userData.arms; if (va) { va[0].rotation.x = -.25 + Math.sin(time * 2.1 + st.ph) * .14; va[1].rotation.x = -.12 + Math.sin(time * 2.1 + st.ph + 1.2) * .1; } } } });
      if (dyn.ember) dyn.ember.intensity = .62 + .25 * Math.sin(time * 3.1) + .12 * Math.sin(time * 7.3);
      if (dyn.policeGlow) { const p = .7 + .3 * Math.sin(time * 1.8); dyn.policeGlow.intensity = .8 * p; dyn.policeGlow.color.setHex(Math.sin(time * 1.8) > 0 ? 0x6eb1ef : 0x8ba9e8); }
      // NPC 轻微呼吸/摆动
      Object.keys(dyn.npcs).forEach(k => { const n = dyn.npcs[k]; if (n.group.visible) n.group.position.y = n.baseY + Math.sin(time * 1.7 + n.phase) * .008; });
      // —— 3D 城区动态：车流 / 行人 / 玩家座驾 ——
      if (dyn.city) {
        for (const p of dyn.city.peds) {
          const pedVisible = p.nightOnly ? nightLife > p.need : ((mins >= 300 && mins < 1080) || nightLife > (p.needBase || 0));
          p.mesh.visible = pedVisible; if (!pedVisible) continue;
          const road = p.road; let px, py;
          if (p.axis === 'h') {
            const sx = road.pathX0 !== undefined ? road.pathX0 : road.x0 + 40, ex = road.pathX1 !== undefined ? road.pathX1 : road.x1 - 40, span = Math.max(120, ex - sx - 40);
            const raw = (((time * p.speed + p.phase) % (span * 2)) + span * 2) % (span * 2), bounce = raw < span ? raw : span * 2 - raw;
            px = sx + 20 + bounce; py = (road.y0 + road.y1) / 2 + p.side * ((road.y1 - road.y0) / 2 + 23);
            p.dirSign = raw < span ? 1 : -1; p.mesh.position.set(rwX(px), .02, rwZ(py)); p.mesh.rotation.y = p.dirSign > 0 ? Math.PI / 2 : -Math.PI / 2;
          } else {
            const sy = road.y0 + 40, ey = road.y1 - 40, span = Math.max(120, ey - sy);
            const raw = (((time * p.speed + p.phase) % (span * 2)) + span * 2) % (span * 2), bounce = raw < span ? raw : span * 2 - raw;
            py = sy + bounce; px = (road.x0 + road.x1) / 2 + p.side * ((road.x1 - road.x0) / 2 + 23);
            p.dirSign = raw < span ? 1 : -1; p.mesh.position.set(rwX(px), .02, rwZ(py)); p.mesh.rotation.y = p.dirSign > 0 ? 0 : Math.PI;
          }
          p.x = px; p.y = py;
          const legs = p.mesh.userData.legs, arms = p.mesh.userData.arms; if (legs) { const sw = Math.sin(time * 6.2 + p.phaseAge) * .5; legs[0].rotation.x = sw; legs[1].rotation.x = -sw; if (arms) { arms[0].rotation.x = -sw * .72; arms[1].rotation.x = sw * .72; } }
          p.mesh.position.y = .02 + Math.abs(Math.sin(time * 6.2 + p.phaseAge)) * .02;
        }
        const city=dyn.city, dt=Math.max(0,Math.min(.1,time-(city.lastTime ?? time)));
        city.lastTime=time;
        const snapshot=getDynamics(), people=snapshot.peds.concat(snapshot.npcs);
        const ride=runtime && runtime.taxi;
        const driver=runtime && runtime.drive;
        if (!(driver && driver.active) && !(ride && ride.phase==='riding')) people.push(state.player);
        const obstacles=city.traffic.filter(t=>t.ready);
        if (driver && driver.active) obstacles.push(driver);
        if (ride && ride.active && ride.vehicle) obstacles.push(ride.vehicle);
        for (const t of city.traffic) {
          const r=t.road,h=t.axis==='h',d=t.dir;
          const start=h ? (r.pathX0 ?? r.x0) : r.y0, end=h ? (r.pathX1 ?? r.x1) : r.y1;
          const lane=(h ? r.y0+r.y1 : r.x0+r.x1)/2+t.laneOffset;
          if (!t.ready) t.pos=d>0 ? start+t.phase%(end-start) : end-t.phase%(end-start);
          let gap=Infinity;
          function check(p,length,width) {
            const ahead=((h?p.x:p.y)-t.pos)*d;
            if (ahead>=0 && Math.abs((h?p.y:p.x)-lane)<width) gap=Math.min(gap,ahead-length);
          }
          for (const p of people) check(p,72,39);
          for (const car of obstacles) if (car!==t) check(car,108,car.axis===t.axis?46:76);
          t.velocity=Math.min(t.speed,(t.velocity??t.speed)+260*dt,Math.sqrt(1200*Math.max(0,gap)));
          t.pos+=d*Math.min(t.velocity*dt,Math.max(0,gap));
          if (t.pos>end || t.pos<start) t.pos=d>0?start:end;
          t.x=h?t.pos:lane; t.y=h?lane:t.pos; t.ready=true;
          t.mesh.position.set(rwX(t.x),.045,rwZ(t.y));
          t.mesh.rotation.y=h?(d>0?0:Math.PI):-d*Math.PI/2;
          rollCar(t.mesh,t.x,t.y,-t.mesh.rotation.y);
        }
        const drive = runtime && runtime.drive;
        dyn.city.playerCars.forEach(c => { c.mesh.visible = false; });
        if (drive && drive.active) {
          const c = dyn.city.playerCars.find(pc => pc.id === state.vehicle.owned) || dyn.city.playerCars[0];
          if (c) {
            c.mesh.visible = drive.camMode !== 'cockpit';
            const bob = Math.sin(time * 18) * Math.min(.018, Math.abs(drive.speed || 0) / 30000);
            c.mesh.position.set(rwX(drive.x), .045 + bob, rwZ(drive.y)); c.mesh.rotation.y = -(drive.heading || 0);
            rollCar(c.mesh,drive.x,drive.y,drive.heading,drive.steer);
          }
        } else if (state.vehicle && state.vehicle.owned) {
          const c = dyn.city.playerCars.find(pc => pc.id === state.vehicle.owned);
          if (c) { const st = D.DRIVE_START || { x: 560, y: 724, heading: 0 }; c.mesh.visible = true; c.mesh.position.set(rwX(st.x), .045, rwZ(st.y)); c.mesh.rotation.y = -st.heading; }
        }
        // 手机叫的出租车：在真实道路上按约到点/接人/送客移动
        const taxiOrder = runtime && runtime.taxi && runtime.taxi.active ? runtime.taxi : null, taxiMesh = dyn.city.taxiMesh;
        if (taxiMesh) {
          if (taxiOrder && taxiOrder.vehicle) {
            taxiMesh.visible = true; const bob = Math.sin(time * 20) * .008;
            taxiMesh.position.set(rwX(taxiOrder.vehicle.x), .045 + bob, rwZ(taxiOrder.vehicle.y)); taxiMesh.rotation.y = -(Number(taxiOrder.vehicle.heading) || 0);
            rollCar(taxiMesh,taxiOrder.vehicle.x,taxiOrder.vehicle.y,taxiOrder.vehicle.heading);
          } else taxiMesh.visible = false;
        }
      }
      // 交互标记 / 回响
      const activeApi = window.__WMRS__ && window.__WMRS__.isInteractableActive;
      dyn.markers.forEach((m, i) => { m.visible = activeApi ? !!activeApi(m.userData.itId) : false; if (m.visible) { m.position.y = m.userData.baseY + Math.sin(time * 2.4 + i * 1.3) * .06; m.rotation.y = time * 1.2; } });
      dyn.echoes.forEach((m, i) => { const on = !state.echoes.includes(m.userData.echoId); const lit = state.flashlight && state.battery > 0; m.visible = on && lit; if (m.visible) { m.position.y = m.userData.baseY + Math.sin(time * 2.1 + i) * .05; m.rotation.y = -time * .8; } });
    }
    function getDynamics() {
      const c = dyn.city; if (!c) return { traffic: [], peds: [] };
      return {
        traffic: c.traffic.map(t => ({ x: t.x, y: t.y, axis: t.axis, len: t.length, wid: t.width })),
        peds: c.peds.filter(p => p.mesh.visible).map(p => ({ x: p.x, y: p.y })),
        npcs: Object.values(dyn.npcs).filter(n=>n.group.visible).map(n=>({x:n.x,y:n.z}))
      };
    }
    // 冻结城市里的静态变换（建筑/铺装/招牌/灯具 9000+ 个对象）；只给真正动的东西留 matrixAutoUpdate
    const dynObjs = [dyn.sunGroup, dyn.moonGroup, dyn.holo, dyn.holoRing, dyn.lights && dyn.lights.moon];
    dyn.glows.forEach(l => dynObjs.push(l.sp));
    dyn.nightStalls.forEach(st => { dynObjs.push(st.group, st.vendor); });
    Object.keys(dyn.npcs).forEach(k => dynObjs.push(dyn.npcs[k].group));
    dyn.city.traffic.forEach(t => dynObjs.push(t.mesh));
    dyn.city.peds.forEach(p => dynObjs.push(p.mesh));
    dyn.city.playerCars.forEach(c => dynObjs.push(c.mesh));
    dynObjs.push(dyn.city.taxiMesh);
    (dyn.markers || []).forEach(m => dynObjs.push(m));
    (dyn.echoes || []).forEach(m => dynObjs.push(m));
    freezeStaticTransforms(g, dynObjs);
    return { id: 'realworld', group: g, update, getDynamics, dyn };
  };

  // ============================================================
  // 引擎核心
  // ============================================================
  const engine = { renderer: null, scene: null, camera: null, canvases: {}, built: {}, currentMap: null, flashlight: null, flashlightFill: null, localGlow: null, state: null, time: 0, lastStateKey: '', debug: { calls: 0, frames: 0 }, peerLayer: null };
  let worldGroup = null;
  const selfGroup = new THREE.Group();

  // 自适应渲染分辨率：帧时间持续偏高就按台阶降像素比（3D 的开销主要在填充率，降分辨率最直接）；
  // 连续很长时间都很流畅才逐级升回上限；scale 是当前画质系数（乘在基线像素比上），cap 是“撑不住”台阶的上限。
  const quality = { scale: 1, cap: 1, min: .55, ema: 16.7, last: 0, holdUntil: 0, quietUntil: 0, slowN: 0, fastN: 0, apply: null };

  function ensureScene() {
    if (engine.scene) return;
    const canvas = engine.canvas;
    // 高分屏（DPR ≥ 1.5）像素本身够密，关掉 MSAA 多重采样省掉每次解析的显存与带宽；普通屏保留抗锯齿。
    // preserveDrawingBuffer 关闭：它会让浏览器每帧整帧拷贝/保留后备缓冲；求援画面共享改用 captureShare() 同步抓帧。
    const hiDPI = (window.devicePixelRatio || 1) >= 1.5;
    engine.renderer = new THREE.WebGLRenderer({ canvas, antialias: !hiDPI, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    // 标题阶段画布隐藏，按舞台实际显示宽度匹配物理像素，最高 2560×1440；再乘自适应画质系数。
    function baseRatio() {
      const host = canvas.parentElement || canvas;
      const width = (host.getBoundingClientRect().width) || W;
      return clamp(Math.round(width * (window.devicePixelRatio || 1) / 16) * 16 / W, 1, 2);
    }
    function applyResolution() {
      const ratio = Math.max(.5, Math.min(2, baseRatio() * quality.scale));
      if (Math.abs(ratio - engine.renderer.getPixelRatio()) > .002) engine.renderer.setPixelRatio(ratio);
    }
    quality.apply = applyResolution;
    quality.apply();
    quality.quietUntil = performance.now() + 4000;
    window.addEventListener('resize', quality.apply);
    engine.renderer.setSize(W, H, false);
    engine.renderer.outputEncoding = THREE.sRGBEncoding;
    engine.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    engine.renderer.toneMappingExposure = 1.08;
    engine.renderer.shadowMap.enabled = false;
    engine.scene = new THREE.Scene();
    engine.peerLayer = new THREE.Group(); engine.peerLayer.name = 'coopPeers'; engine.scene.add(engine.peerLayer);
    engine.selfLayer = new THREE.Group(); engine.selfLayer.name = 'thirdPersonSelf'; engine.scene.add(engine.selfLayer);
    selfGroup.visible = false; engine.selfLayer.add(selfGroup);
    engine.camera = new THREE.PerspectiveCamera(72, W / H, 0.06, 500);
    engine.camera.rotation.order = 'YXZ';
    engine.scene.add(engine.camera);
    // 第一人称手电：聚光 + 近身溢光
    engine.flashlight = new THREE.SpotLight(0xffe6c2, 1.55, 26, Math.PI * 0.19, 0.55, 1.15);
    engine.flashlight.position.set(0.14, -0.16, -0.08);
    engine.flashlight.target.position.set(0, -0.06, -6);
    engine.camera.add(engine.flashlight); engine.camera.add(engine.flashlight.target);
    engine.flashlightFill = new THREE.PointLight(0xffdcb0, .32, 4.2, 2); engine.flashlightFill.position.set(.1, -.1, -.3); engine.camera.add(engine.flashlightFill);
    engine.localGlow = new THREE.PointLight(0xffc986, 0, 8, 2); engine.scene.add(engine.localGlow);
    // 第一人称手臂与手电筒（固定在相机右下方）
    const arm = new THREE.Group(); arm.position.set(0.37, -0.42, -0.64);
    const sleeve = box(arm, .082, .082, .38, lam(0x24374b), 0, 0, .05); sleeve.rotation.set(.26, .12, 0);
    const cuff = box(arm, .095, .09, .06, lam(0x1a2837), 0, .01, -.15); cuff.rotation.set(.1, .1, 0);
    const hand = sph(arm, .054, lam(0xd4b597), .012, .02, -.23, 1.1, .86, 1.15);
    const torch = new THREE.Group(); torch.position.set(.018, .04, -.30); torch.rotation.set(.03, .06, 0);
    cyl(torch, .025, .029, .24, lam(0xb89c64), 0, 0, 0, 10).rotation.x = Math.PI / 2; cyl(torch, .042, .029, .06, lam(0x252a2c), 0, 0, -.145, 12).rotation.x = Math.PI / 2; const lens = new THREE.Mesh(new THREE.CircleGeometry(.034, 14), bas(0xfff0c6, { toneMapped: false })); lens.position.set(0, 0, -.178); torch.add(lens); arm.add(torch);
    arm.position.x = -.37;
    arm.visible = false; engine.arm = arm; engine.camera.add(arm); engine.armBasePos = { x: -.37, y: -.42, z: -.64 };
    // 右手武器/道具握持臂：第一人称与第三人称共用同一套攻击姿态
    engine.fpRig = makeHeldRig(0x24374b, true); engine.fpRig.group.position.set(.35, -.42, -.62); engine.fpRig.group.visible = false; engine.camera.add(engine.fpRig.group);
    engine.selfRig = makeHeldRig(0x4b3a35, false); engine.selfRig.group.visible = false;
    engine.debug.threeRev = THREE.REVISION;
  }
  // 每帧末尾调一次：ema > 20ms（低于 ~50fps）连续 0.5s 就降一档；ema < 18ms 持续很长时间才往回升。
  function tuneResolution() {
    const now = performance.now();
    const d = quality.last ? now - quality.last : 0;
    quality.last = now;
    if (!(d > 4 && d < 200)) return; // 切后台、首次卡顿尖峰不参与统计
    quality.ema += (d - quality.ema) * .08;
    if (now < quality.quietUntil) { quality.slowN = 0; return; } // 建图/切图后的卡顿期不计入
    const slow = quality.ema > 20, fast = quality.ema < 18;
    quality.slowN = slow ? quality.slowN + 1 : 0;
    if (fast) quality.fastN++; else if (slow) quality.fastN = 0;
    if (now < quality.holdUntil || !quality.apply) return;
    if (quality.slowN > 45 && quality.scale > quality.min) {
      quality.cap = Math.min(quality.cap, quality.scale - .05);
      quality.scale = Math.max(quality.min, quality.scale - .15);
      quality.holdUntil = now + 1500; quality.slowN = 0; quality.fastN = 0; quality.ema = 16.7; quality.apply();
    } else if (quality.fastN > 600) {
      quality.fastN = 0;
      if (quality.scale < quality.cap) { quality.scale = Math.min(quality.cap, quality.scale + .05); quality.holdUntil = now + 3000; quality.apply(); }
      else if (quality.cap < 1) quality.cap = Math.min(1, quality.cap + .05); // 长时间流畅才放宽上限，避免反复试错
    }
  }

  // 求援画面共享：在同一个任务里同步渲染一帧并立刻画进 2D 画布，因此渲染器不必开 preserveDrawingBuffer。
  function captureShare(ctx, dx, dy, dw, dh) {
    if (!engine.renderer || !engine.scene || !engine.camera) return false;
    try { engine.renderer.render(engine.scene, engine.camera); ctx.drawImage(engine.canvas, dx || 0, dy || 0, dw || 640, dh || 360); return true; } catch (e) { return false; }
  }

  // 静态变换冻结：表世界 9000+ 个建筑/铺装/招牌网格永远不动，冻结后 three 每帧不再为它们重算本地矩阵；
  // 只有动态物（车流、行人、摊位、标记、日月等）保留 matrixAutoUpdate。
  function freezeStaticTransforms(root, dynamicList) {
    root.updateMatrixWorld(true);
    root.traverse(o => { o.matrixAutoUpdate = false; });
    for (const obj of dynamicList) {
      if (!obj) continue;
      for (let p = obj; p; p = p.parent) { if (p.matrixAutoUpdate === false) { p.matrixAutoUpdate = true; if (p !== obj) p.updateMatrix(); } }
      obj.traverse(c => { c.matrixAutoUpdate = true; });
    }
  }

  function applyCameraLighting(mapId) {
    if (mapId === 'apartment') { engine.scene.background = new THREE.Color(0x05070b); engine.scene.fog = new THREE.FogExp2(0x05070b, 0.022); engine.scene.fog.color.setHex(0x05070b); }
    else if (mapId === 'indoor') { engine.scene.background = new THREE.Color(0x15110f); engine.scene.fog = new THREE.FogExp2(0x171310, 0.011); engine.scene.fog.color.setHex(0x171310); }
    else { engine.scene.background = new THREE.Color(0x16212c); engine.scene.fog = new THREE.FogExp2(0x182430, 0.0082); }
    engine.scene.fog.density = mapId === 'apartment' ? 0.022 : mapId === 'indoor' ? 0.011 : 0.0082;
  }
  function ensureBuilt(mapId) {
    if (engine.built[mapId]) return engine.built[mapId];
    const builder = Game3DBuilders[mapId];
    if (!builder) throw new Error('3D 场景生成器缺失：' + mapId);
    const w = builder(); w.group.visible = false; engine.scene.add(w.group); engine.built[mapId] = w; return w;
  }

  function init(canvas) {
    engine.canvas = canvas; ensureScene();
    engine.camera.fov = 72; engine.camera.updateProjectionMatrix();
    return true;
  }

  function setCameraFromState(state, runtime, time) {
    const p = state.player, mapId = state.map, cam = engine.camera;
    engine.runtime = runtime;
    const hole = mapId === 'apartment' && runtime?.peep;
    const drive = mapId === 'realworld' && runtime && runtime.drive && runtime.drive.active ? runtime.drive : null;
    const taxiRide = mapId === 'realworld' && runtime && runtime.taxi && runtime.taxi.active && runtime.taxi.phase === 'riding' && runtime.taxi.vehicle ? runtime.taxi : null;
    const third = !!(!hole && !drive && !taxiRide && runtime && runtime.viewMode === 'third' && runtime.cam3p);
    engine.thirdPerson = third;
    const wantFov = hole ? 108 : drive ? 70 : taxiRide ? 68 : third ? 62 : 72;
    if (taxiRide) {
      // 出租车乘客视角：在路面后上方追尾跟随黄色出租车，能看见车辆沿街区行驶与到站
      const tx = Number(taxiRide.vehicle.x) || 0, ty = Number(taxiRide.vehicle.y) || 0, hd = Number(taxiRide.vehicle.heading) || 0;
      const wx = rwX(tx), wz = rwZ(ty), fx = Math.cos(hd), fz = Math.sin(hd);
      engine.floorBase = 0; engine.baseEye = 2.6;
      cam.position.set(wx - fx * 7.4, 3.35 + Math.sin((Number(time) || 0) * 6) * .015, wz - fz * 7.4);
      cam.up.set(0, 1, 0); cam.lookAt(wx + fx * 5.6, 1.15, wz + fz * 5.6); cam.updateMatrixWorld(true);
      return;
    }
    if (cam.fov !== wantFov) { cam.fov = wantFov; cam.updateProjectionMatrix(); }
    if (drive) {
      // 3D 驾驶：相机直接跟随同一世界中的车辆；追尾臂沿后退方向避让建筑
      const wz = rwZ(p.y), wx = rwX(p.x);
      const fx = -Math.sin(Number(p.yaw) || 0), fz = -Math.cos(Number(p.yaw) || 0);
      engine.floorBase = 0; engine.baseEye = drive.camMode === 'cockpit' ? 1.48 : 3.55;
      if (drive.camMode === 'cockpit') {
        cam.position.set(wx + fx * .22, 1.48, wz + fz * .22);
        cam.rotation.set(-.025, Number(p.yaw) || 0, 0);
        cam.updateMatrixWorld(true);
        return;
      }
      let allow = 0;
      if (window.GameWorld) {
        for (let d = 18; d <= 220; d += 18) {
          const cx = p.x - fx * d, cy = p.y - fz * d;
          if (window.GameWorld.collidesAt(cx, cy, 20, 'realworld', state)) break;
          allow = d;
        }
      }
      const arm = Math.max(.75, allow * RW_S);
      cam.position.set(wx - fx * arm + .0, 3.55, wz - fz * arm);
      cam.up.set(0, 1, 0); cam.lookAt(wx + fx * 7.2, 1.12, wz + fz * 7.2);
      cam.updateMatrixWorld(true);
      return;
    }
    if (third) {
      // 第三人称：游戏逻辑在主循环里算好带墙体/家具避障与天花/地面高度限制的相机位姿，这里直接应用并看向角色上身
      // 仍需维护当前楼层/基座等引擎状态（公寓按 engine.currentFloor 只渲染当前层 ±1，漏掉会让整栋楼被剔除成黑屏）
      if (mapId === 'apartment') { engine.currentFloor = D.floorAtY(p.y); engine.floorBase = aptZone(p.x, p.y).base; engine.baseEye = aptElevAt(p.x, p.y) + APT_EYE; }
      else if (mapId === 'indoor') { engine.floorBase = 0; engine.baseEye = IND_EYE; }
      else { engine.floorBase = 0; engine.baseEye = RW_EYE; }
      const c = runtime.cam3p;
      cam.position.set(c.x, c.y, c.z); cam.up.set(0, 1, 0); cam.lookAt(c.tx, c.ty, c.tz);
      cam.updateMatrixWorld(true);
      return;
    }
    let x, y, z, eye;
    if (mapId === 'apartment') {
      x = (p.x - 640) * APT_S; z = ((p.y - D.floorTop(D.floorAtY(p.y))) - 300) * APT_S;
      const crouch = state.crouch ? (state.flags.skill_hide ? .78 : .9) : 1;
      const bob = p.moving ? Math.sin(p.anim * 13) * .028 : Math.sin(time * 1.7) * .008;
      eye = aptElevAt(p.x, p.y) + APT_EYE * crouch + bob;
      engine.baseEye = eye; engine.floorBase = aptZone(p.x, p.y).base; engine.currentFloor = D.floorAtY(p.y);
    } else if (mapId === 'indoor') {
      x = (p.x - 600) * IND_S; z = (p.y - 400) * IND_S;
      const crouch = state.crouch ? .88 : 1;
      const bob = p.moving ? Math.sin(p.anim * 12) * .024 : Math.sin(time * 1.6) * .006;
      eye = IND_EYE * crouch + bob; engine.baseEye = eye; engine.floorBase = 0;
    } else {
      x = rwX(p.x); z = rwZ(p.y); const bob = p.moving ? Math.sin(p.anim * 12) * .026 : Math.sin(time * 1.6) * .006; eye = (state.crouch ? 1.3 : RW_EYE) + bob;
    }
    if (hole) {
      cam.position.copy(apos(hole.x, hole.y + 15, 1.55));
      cam.rotation.set(0, Math.PI, 0);
      cam.updateMatrixWorld(true);
      return;
    }
    cam.position.set(x, eye + jumpLift(runtime.myEmote) * 0.65, z);
    cam.rotation.y = p.yaw || 0; cam.rotation.x = p.pitch || 0; cam.rotation.z = 0;
    cam.updateMatrixWorld(true);
  }

  // ---------- 双人联机：队友名牌 / 地面标记 / 混元3D GLB 模型 ----------
  const peerGroups = {}, peerModelCache = {};
  function makePeerTag(text, color) {
    const cv = document.createElement('canvas'); cv.width = 320; cv.height = 80; const c = cv.getContext('2d');
    c.fillStyle = 'rgba(5,10,16,.74)'; c.beginPath(); c.roundRect ? c.roundRect(8, 14, 304, 50, 10) : c.rect(8, 14, 304, 50); c.fill();
    c.strokeStyle = color || '#7fd0c0'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#f3ead8'; c.font = '600 26px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(text || '队友').slice(0, 10), 160, 40);
    const tex = new THREE.CanvasTexture(cv); tex.needsUpdate = true;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false })); sp.scale.set(1.62, .4, 1); sp.renderOrder = 50; return sp;
  }
  // file:// 下 Chromium 禁止 XHR 读取本地 .glb（CORS），所以 tools/sync_player_models.py 会为 ready 模型额外生成
  // <id>.embedded.js（window.WMRS_EMBEDDED_MODELS[id] = base64）。这里优先正常加载 http(s) 的 .glb；
  // file:// 或正常加载失败时，用 <script> 加载嵌入副本再 GLTFLoader.parse，保证单机与联机房主自己的模型一致。
  function tryEmbeddedAvatar(avatarId, ok, fail) {
    const def = (window.GameData.AVATARS || []).find(a => a.id === avatarId);
    if (!def) { fail && fail(new Error('unknown avatar: ' + avatarId)); return; }
    const gname = 'WMRS_EMBEDDED_MODELS';
    const parseIt = () => {
      try {
        const b64 = window[gname] && window[gname][avatarId];
        if (!b64) throw new Error('embedded model data missing: ' + avatarId);
        const bin = atob(b64); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        new THREE.GLTFLoader().parse(bytes.buffer, '', ok, err => { fail && fail(err || new Error('embedded GLB parse failed')); });
      } catch (e) { fail && fail(e); }
    };
    if (window[gname] && window[gname][avatarId]) { parseIt(); return; }
    const sel = 'script[data-wmrs-embedded="' + avatarId + '"]';
    let s = document.querySelector(sel);
    if (s) {
      if (s.dataset.loaded === '1') { parseIt(); return; }
      s.addEventListener('load', () => { s.dataset.loaded = '1'; parseIt(); }, { once: true });
      s.addEventListener('error', () => fail && fail(new Error('embedded model script load error')), { once: true });
      return;
    }
    s = document.createElement('script');
    s.src = encodeURI(def.model.replace(/\.glb$/i, '.embedded.js'));
    s.dataset.wmrsEmbedded = avatarId;
    s.onload = () => { s.dataset.loaded = '1'; parseIt(); };
    s.onerror = () => fail && fail(new Error('embedded model script load error: ' + avatarId));
    document.head.appendChild(s);
  }
  function loadAvatarGltf(avatarId, ok, fail) {
    const def = (window.GameData.AVATARS || []).find(a => a.id === avatarId);
    if (!def || !window.THREE || !THREE.GLTFLoader) { fail && fail(new Error('GLTFLoader unavailable')); return; }
    let settled = false;
    const success = g => { if (settled) return; settled = true; ok(g); };
    const failWithFallback = err => {
      if (settled) return;
      tryEmbeddedAvatar(avatarId, success, e2 => { if (settled) return; settled = true; fail && fail(err || e2); });
    };
    if (location.protocol === 'file:') {
      tryEmbeddedAvatar(avatarId, success, e => { if (settled) return; settled = true; fail && fail(e); });
      return;
    }
    try { new THREE.GLTFLoader().load(encodeURI(def.model), success, undefined, failWithFallback); }
    catch (e) { failWithFallback(e); }
  }
  function getPeerTemplate(avatarId) {
    const def = (window.GameData.AVATARS || []).find(a => a.id === avatarId); if (!def) return null;
    let cache = peerModelCache[avatarId];
    // 优先阶：混元3D GLB（只有清单标记 ready 才加载）；未就绪/加载中/加载失败时，先用游戏内置初始人物模型代用。
    const ready = !!(window.AVATAR_MODELS && window.AVATAR_MODELS[avatarId] && window.AVATAR_MODELS[avatarId].ready);
    if (!cache) cache = peerModelCache[avatarId] = { status: 'initial', template: null, initial: null, loading: false };
    if (ready && !cache.loading && !cache.tried && THREE.GLTFLoader) {
      cache.tried = true; cache.loading = true;
      try {
        loadAvatarGltf(avatarId, gltf => {
          try {
            const root = gltf.scene || gltf.scenes[0]; const box = new THREE.Box3().setFromObject(root); const size = box.getSize(new THREE.Vector3());
            // 已是游戏尺寸（1.3~1.9m）的 GLB 保持原身高（如荷花少女 1.58m）；其它尺寸归一化为 1.72m
            if (size.y < 1.3 || size.y > 1.9) root.scale.setScalar(1.72 / Math.max(.001, size.y));
            const nb = new THREE.Box3().setFromObject(root); const ctr = nb.getCenter(new THREE.Vector3()); root.position.x -= ctr.x; root.position.z -= ctr.z; root.position.y -= nb.min.y;
            cache.clips = gltf.animations || []; cache.static = cache.clips.length === 0;
            cache.template = root; cache.status = 'ready'; cache.loading = false;
          } catch (e) { cache.status = 'initial'; cache.loading = false; }
        }, () => { cache.status = 'initial'; cache.loading = false; });
      } catch (e) { cache.status = 'initial'; cache.loading = false; }
    }
    if (cache.status === 'ready' && cache.template) return cache.template;
    // 初始内置模型：makePerson 的 player_<id>（与 4 套参考形象同色系的低模），不是混元3D产物
    if (!cache.initial) { try { cache.initial = makePerson('player_' + avatarId); } catch (e) { cache.initial = null; } }
    return cache.initial;
  }
  // 玩家 GLB 动作选择器（适配不同动作集：新荷花少女 GLB 为 Idle/Walk/Run/Jump/CrouchIdle/CrouchWalk）
  function jumpLift(emote) {
    if (!emote || emote.name !== 'Jump') return 0;
    const t = (Date.now() - emote.start) / (emote.until - emote.start);
    return t > 0 && t < 1 ? 0.42 * Math.sin(Math.PI * t) ** 2 : 0;
  }
  function isOneShotClip(name) { return name === 'Jump' || name === 'Greet' || name === 'Twirl'; }
  function pickPlayerClip(acts, o) {
    if (!acts) return 'Idle';
    const has = n => !!acts[n];
    if (o.emote && o.emoteActive && has(o.emote)) return o.emote;
    if (o.moving) {
      if (o.crouch && has('CrouchWalk')) return 'CrouchWalk';
      if (o.running && has('Run')) return 'Run';
      if (has('Walk')) return 'Walk';
    }
    if (o.crouch) {
      if (has('CrouchIdle')) return 'CrouchIdle';
      if (has('Idle')) return 'Idle';
    }
    return has('Idle') ? 'Idle' : (Object.keys(acts)[0] || 'Idle');
  }
  function updatePeerLayer(state, runtime, sec, dt) {
    if (!engine.peerLayer) return;
    const peers = (runtime && runtime.peers) || []; const seen = {};
    peers.forEach(peer => {
      if (!peer || !peer.id) return; seen[peer.id] = true;
      const def = (window.GameData.AVATARS || []).find(a => a.id === peer.avatar); const color = (def && def.color) || '#7fd0c0';
      let g = peerGroups[peer.id];
      if (!g) {
        g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.RingGeometry(.34, .43, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: .72, side: THREE.DoubleSide, depthWrite: false }));
        ring.rotation.x = -Math.PI / 2; ring.position.y = .035; g.add(ring); g.userData.ring = ring;
        const tag = makePeerTag(peer.name || '队友', color); tag.position.y = 2.12; g.add(tag); g.userData.tag = tag;
        g.userData.holder = new THREE.Group(); g.add(g.userData.holder); g.userData.modelAvatar = null;
        engine.peerLayer.add(g); peerGroups[peer.id] = g;
      }
      const tpl0 = getPeerTemplate(peer.avatar);
      const wantStatus = (tpl0 && peerModelCache[peer.avatar] && peerModelCache[peer.avatar].status === 'ready') ? 'ready' : 'initial';
      if (g.userData.modelAvatar !== peer.avatar || g.userData.modelStatus !== wantStatus) {
        g.userData.modelAvatar = peer.avatar; g.userData.modelStatus = wantStatus; while (g.userData.holder.children.length) g.userData.holder.remove(g.userData.holder.children[0]);
        g.userData.mixer = null; g.userData.actions = null; g.userData.activeClip = null; g.userData.emoteName = ''; g.userData.emoteUntil = 0; g.userData.lastEmoteSeq = -1;
        if (wantStatus === 'ready' && tpl0) {
          try {
            // 骨骼网格必须用 SkeletonUtils.clone 重新绑定克隆后的骨骼；普通 clone(true) 的 skeleton 仍指向原模板骨骼，会导致模型不可见/错位
            const clone = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(tpl0) : tpl0.clone(true);
            g.userData.holder.add(clone);
            const clips = (peerModelCache[peer.avatar] && peerModelCache[peer.avatar].clips) || [];
            // 只有带骨骼动作片段的 GLB（如荷花少女）才创建 AnimationMixer；无动画的静态模型（如星辉少年）走下面的程序化姿态分支
            if (clips.length > 0) {
              const mixer = new THREE.AnimationMixer(clone); const actions = {};
              clips.forEach(cl => { const act = mixer.clipAction(cl); const once = isOneShotClip(cl.name); act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); act.clampWhenFinished = once; actions[cl.name] = act; });
              g.userData.mixer = mixer; g.userData.actions = actions;
            }
          } catch (e) { g.userData.mixer = null; }
        } else if (tpl0) { try { g.userData.holder.add(tpl0.clone(true)); } catch (e) { __wdbg(e); } }
      }
      const sameMap = peer.map === state.map; let visible = sameMap, pos = null;
      if (sameMap) { pos = worldPos(state.map, peer.x, peer.y, 0); if (state.map === 'apartment') visible = Math.abs(D.floorAtY(peer.y) - D.floorAtY(state.player.y)) <= 1; }
      g.visible = visible;
      if (pos) {
        const bob = peer.moving ? Math.sin(sec * 9 + (peer.x || 0) * .05) * .012 : Math.sin(sec * 1.8 + (peer.x || 0) * .03) * .006;
        g.position.set(pos.x, pos.y + .02 + bob, pos.z);
        g.rotation.y = (Number(peer.yaw) || 0) + Math.PI;
        if (g.userData.tag) g.userData.tag.position.y = (g.userData.modelStatus === 'ready' ? 1.9 : 2.12) + Math.sin(sec * 2 + (peer.x || 0)) * .025;
        // 动作驱动：GLB 有骨骼动画 → AnimationMixer；内置初始低模 → 程序化起伏
        if (g.userData.mixer && g.userData.actions) {
          const acts = g.userData.actions;
          if (peer.emote) {
            const seq = peer.emoteSeq || 0;
            if (seq !== g.userData.lastEmoteSeq) {
              if (g.userData.activeClip === 'Jump') acts.Jump.reset().play();
              g.userData.lastEmoteSeq = seq; g.userData.emoteName = peer.emote;
              const dur = (acts[peer.emote] && acts[peer.emote].getClip().duration) || 1.5;
              g.userData.emoteUntil = sec + dur;
            }
          }
          const want = pickPlayerClip(acts, { moving: !!peer.moving, running: !!peer.running, crouch: !!peer.crouch, emote: g.userData.emoteName, emoteActive: sec < (g.userData.emoteUntil || 0) });
          if (g.userData.activeClip !== want) {
            const prev = g.userData.activeClip && acts[g.userData.activeClip]; const next = acts[want];
            if (next) { if (prev && prev !== next) prev.fadeOut(0.14); next.reset(); next.setEffectiveWeight(1); next.fadeIn(0.14); next.play(); g.userData.activeClip = want; }
          }
          g.userData.mixer.update(dt || 0.016);
          g.userData.holder.position.y = 0; g.userData.holder.rotation.z = 0; g.userData.holder.rotation.x = 0; g.userData.holder.scale.y = 1;
        } else {
          if (peer.emote === 'Jump' && peer.emoteSeq !== g.userData.lastEmoteSeq) {
            g.userData.lastEmoteSeq = peer.emoteSeq;
            const start = Date.now();
            g.userData.jump = { name: 'Jump', start, until: start + 1070 };
          }
          g.position.y += jumpLift(g.userData.jump);
          const mv = !!peer.moving;
          // 静态 GLB（无骨骼）与内置低模共用程序化步伐：行走/奔跑起伏、前倾、待机呼吸、蹲下压低、跳跃腾空
          const sp = peer.running ? 13 : 8;
          g.userData.holder.scale.y = peer.crouch ? 0.84 : 1;
          g.userData.holder.position.y = mv ? Math.abs(Math.sin(sec * sp)) * (peer.running ? 0.04 : 0.024) : Math.sin(sec * 1.6 + (peer.x || 0) * .03) * 0.006;
          g.userData.holder.rotation.z = mv ? Math.sin(sec * sp) * (peer.running ? 0.05 : 0.035) : Math.sin(sec * 1.1) * 0.008;
          g.userData.holder.rotation.x = mv ? (peer.running ? 0.07 : 0.04) : 0;
        }
      }
    });
    Object.keys(peerGroups).forEach(id => { if (!seen[id]) peerGroups[id].visible = false; });
  }

  // ---------- 第三人称自己的角色：按所选形象加载混元 GLB（或内置初始低模）+ 动作状态机 ----------
  function updateSelfLayer(state, runtime, sec, dt) {
    if (!engine.selfLayer) return;
    const taxiOn = !!(runtime && runtime.taxi && runtime.taxi.phase === 'riding');
    const third = !!(runtime && !(runtime.drive && runtime.drive.active) && !taxiOn && runtime.viewMode === 'third' && runtime.cam3p && state && state.player);
    if (!third) { selfGroup.visible = false; return; }
    const avatars = window.GameData.AVATARS || [];
    const avatarId = (state.avatar && avatars.some(a => a.id === state.avatar)) ? state.avatar : ((avatars[0] && avatars[0].id) || 'nv1');
    const tpl = getPeerTemplate(avatarId);
    const wantStatus = (tpl && peerModelCache[avatarId] && peerModelCache[avatarId].status === 'ready') ? 'ready' : 'initial';
    if (selfGroup.userData.modelAvatar !== avatarId || selfGroup.userData.modelStatus !== wantStatus) {
      selfGroup.userData.modelAvatar = avatarId; selfGroup.userData.modelStatus = wantStatus;
      while (selfGroup.children.length) selfGroup.remove(selfGroup.children[0]);
      selfGroup.userData.mixer = null; selfGroup.userData.actions = null; selfGroup.userData.activeClip = null;
      selfGroup.userData.emoteName = ''; selfGroup.userData.emoteUntil = 0; selfGroup.userData.lastEmoteSeq = -1;
      if (wantStatus === 'ready' && tpl) {
        try {
          const clone = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(tpl) : tpl.clone(true);
          selfGroup.add(clone);
          const clips = (peerModelCache[avatarId] && peerModelCache[avatarId].clips) || [];
          // 仅带动画片段的 GLB 使用骨骼混合器；静态模型交给 else 分支做程序化姿态
          if (clips.length > 0) {
            const mixer = new THREE.AnimationMixer(clone); const actions = {};
            clips.forEach(cl => { const act = mixer.clipAction(cl); const once = isOneShotClip(cl.name); act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); act.clampWhenFinished = once; actions[cl.name] = act; });
            selfGroup.userData.mixer = mixer; selfGroup.userData.actions = actions;
          }
        } catch (e) { selfGroup.userData.mixer = null; }
      } else if (tpl) { try { selfGroup.add(tpl.clone(true)); } catch (e) { __wdbg(e); } }
    }
    const p = state.player;
    const pos = worldPos(state.map, p.x, p.y, 0);
    const camDist = runtime.cam3p.dist;
    // 相机被墙挤到贴脸时隐藏自己的模型，避免看到模型内部
    selfGroup.visible = camDist >= 0.6;
    selfGroup.position.set(pos.x, pos.y + 0.015, pos.z);
    selfGroup.rotation.set(0, (Number(p.yaw) || 0) + Math.PI, 0);
    const running = !!runtime.myRunning;
    if (selfGroup.userData.mixer && selfGroup.userData.actions) {
      const acts = selfGroup.userData.actions;
      if (runtime.myEmote && Date.now() < runtime.myEmote.until) {
        const seq = runtime.myEmoteSeq || 0;
        if (seq !== selfGroup.userData.lastEmoteSeq) {
          if (selfGroup.userData.activeClip === 'Jump') acts.Jump.reset().play();
          selfGroup.userData.lastEmoteSeq = seq; selfGroup.userData.emoteName = runtime.myEmote.name;
          const dur = (acts[runtime.myEmote.name] && acts[runtime.myEmote.name].getClip().duration) || 1.5;
          selfGroup.userData.emoteUntil = sec + dur;
        }
      }
      const want = pickPlayerClip(acts, { moving: !!p.moving, running: running, crouch: !!state.crouch, emote: selfGroup.userData.emoteName, emoteActive: sec < (selfGroup.userData.emoteUntil || 0) });
      if (selfGroup.userData.activeClip !== want) {
        const prev = selfGroup.userData.activeClip && acts[selfGroup.userData.activeClip]; const next = acts[want];
        if (next) { if (prev && prev !== next) prev.fadeOut(0.14); next.reset(); next.setEffectiveWeight(1); next.fadeIn(0.14); next.play(); selfGroup.userData.activeClip = want; }
      }
      selfGroup.userData.mixer.update(dt || 0.016);
      selfGroup.position.y = pos.y + 0.015;
      selfGroup.scale.y = 1; selfGroup.rotation.x = 0; selfGroup.rotation.z = 0;
    } else {
      // 内置初始低模 + 无骨骼的静态 GLB（星辉少年）：轻量程序化步伐、前倾、呼吸、蹲下压低
      const mv = !!p.moving; const sp = running ? 13 : 8;
      selfGroup.scale.y = state.crouch ? 0.84 : 1;
      selfGroup.position.y = pos.y + 0.015 + jumpLift(runtime.myEmote) + (mv ? Math.abs(Math.sin(sec * sp)) * (running ? 0.04 : 0.024) : Math.sin(sec * 1.7) * 0.006);
      selfGroup.rotation.x = mv ? (running ? 0.07 : 0.04) : 0;
      selfGroup.rotation.z = mv ? Math.sin(sec * sp) * (running ? 0.05 : 0.035) : Math.sin(sec * 1.1) * 0.008;
    }
    // 地球 Online 移植的白裙小提琴手/紫衣长发客：直接驱动肩、髋、裙摆与小提琴关节做行走和攻击
    const earthPosed = !!(window.GameEarthAvatars && window.GameEarthAvatars.pose && window.GameEarthAvatars.pose(selfGroup, runtime, sec, dt || 0.016, state));
    // 其余玩家形象（骨骼 GLB / 静态 GLB / 内置低模）通用：挥砍时整体前压，握持臂同步挥动
    const ca = runtime && runtime.combat && runtime.combat.action;
    if (!earthPosed && ca && ca.kind !== 'dodge') {
      if (ca.phase === 'telegraph') selfGroup.rotation.x -= 0.15 * Math.min(1, ca.t / Math.max(0.08, ca.windup || 0.4));
      else if (ca.phase === 'recover') { const sw = Math.max(0, 1 - ca.t / Math.max(0.1, ca.recover || 0.45) * 3.2); selfGroup.rotation.x -= 0.25 * sw; selfGroup.rotation.z += (ca.kind === 'heavy' ? 0.08 : 0.045) * sw; }
    }
  }

  function update(sec, state, runtime, dt) {
    const map = state.map, built = engine.built[map]; if (!built) return;
    engine.state = state; engine.time = sec;
    // 楼层可见性：公寓只显示当前层 ±1，几乎消除远处房间的 draw call
    if (map === 'apartment' && built.setFloorVisible) built.setFloorVisible(engine.currentFloor, state);
    if (built.update) built.update(state, sec, runtime, engine);
    try { updatePeerLayer(state, runtime, sec, dt); } catch (e) { /* 队友显示失败不影响主渲染 */ }
    try { updateSelfLayer(state, runtime, sec, dt); } catch (e) { /* 自身模型显示失败不影响主渲染 */ }
    updateHeldVisuals(state, runtime, sec);
    // 手电
    const lightOn = state.map === 'apartment' ? (state.flashlight && state.battery > 0) : false;
    engine.flashlight.intensity = lightOn ? 1.78 * (.94 + .06 * Math.sin(sec * 2.7)) : 0;
    engine.flashlightFill.intensity = lightOn ? .36 : 0;
    engine.arm.visible = !runtime.peep && lightOn && !engine.thirdPerson;
    engine.arm.position.y = engine.armBasePos.y + (state.player.moving ? Math.sin(state.player.anim * 12) * .012 : 0);
    // 场景局部暖光：逐帧放到当前层/当前区域的关键发光点
    let glow = null;
    if (map === 'apartment') {
      const f = engine.currentFloor; const fl = state.flags;
      const zone = built.zoneGlow ? built.zoneGlow(f, state, D.floorAtY(state.player.y)) : null;
      if (zone) glow = zone;
      const p = state.player;
      // 1044 / 1031 / 1034 / 1052 关键暖光点
      if (f === 4) { const tv = aptZone(p.x, p.y); }
    } else if (map === 'indoor') {
      const q = ipos(state.player.x, state.player.y, 2.55);
      glow = { x: q.x, y: q.y, z: q.z, color: 0xffd3a0, intensity: .34, dist: 15 };
    } else {
      const pHour = ((((Number(state.worldMinutes) || 0) % 1440) + 1440) % 1440) / 60;
      const pDay = pHour >= 6 && pHour < 18 ? Math.sin((pHour - 6) / 12 * Math.PI) : 0;
      glow = { x: rwX(state.player.x), y: 2.5, z: rwZ(state.player.y), color: 0xffb97d, intensity: .05 + (1 - pDay) * .26, dist: 15 };
    }
    if (glow) { engine.localGlow.color.setHex(glow.color || 0xffc986); engine.localGlow.intensity = (map === 'apartment' ? 2.15 : 1.0) * glow.intensity; engine.localGlow.distance = (glow.dist || 9) * 1.25; engine.localGlow.position.set(glow.x, glow.y, glow.z); } else engine.localGlow.intensity = 0;
    // NPC/怪物/家族等动态实体的统一层可见性
    if (map === 'apartment' && built.filterEntities) built.filterEntities(state, engine.currentFloor, sec, runtime);
    updateEnemyLabels(state, runtime);
    updateDamageNumbers(state);
  }
  function updateHeldVisuals(state, runtime, time) {
    const driving = !!(runtime && ((runtime.drive && runtime.drive.active) || (runtime.taxi && runtime.taxi.active && runtime.taxi.phase === 'riding')));
    const id = driving ? '' : heldDisplayId(state, runtime);
    const av = (window.GameData.AVATARS || []).find(a => a.id === state.avatar) || window.GameData.AVATARS[0];
    let sleeveHex = 0x24374b; try { sleeveHex = av && av.color ? new THREE.Color(av.color).getHex() : sleeveHex; } catch (e) { __wdbg(e); }
    const fp = engine.fpRig;
    if (fp) {
      const vis = !!id && !engine.thirdPerson && !driving && !(runtime && runtime.peep);
      fp.group.visible = vis;
      if (vis) {
        if (fp.group.userData.sleeveHex !== sleeveHex) { fp.group.userData.sleeveHex = sleeveHex; fp.sleeve.material = lam(sleeveHex); fp.cuff.material = lam(0x1b232c); }
        setRigItem(fp, id); poseRig(fp, state, runtime, time, true);
      }
    }
    const sr = engine.selfRig;
    if (sr) {
      const third = !!(runtime && !driving && runtime.viewMode === 'third' && runtime.cam3p);
      if (third && selfGroup.visible && id) {
        if (sr.group.parent !== selfGroup) selfGroup.add(sr.group);
        sr.group.visible = true;
        if (sr.group.userData.sleeveHex !== sleeveHex) { sr.group.userData.sleeveHex = sleeveHex; sr.sleeve.material = lam(sleeveHex); sr.cuff.material = lam(0x1b232c); }
        setRigItem(sr, id); poseRig(sr, state, runtime, time, false);
      } else sr.group.visible = false;
    }
  }
  const enemyLabelPool = new Map();
  const labelSeen = new Set(), labelList = [], labelVec = new THREE.Vector3();
  const damageNumberPool = [];
  const damageVec = new THREE.Vector3();
  function spawnDamageNumber(px, py, amount, opts) {
    opts = opts || {}; const root = document.getElementById('damageLayer'); if (!root) return false;
    const now = performance.now(), amt = Math.round(Number(amount) || 0), shield = Math.round(Number(opts.shield) || 0);
    const mk = (text, cls, ddx, ddy, rise) => {
      const el = document.createElement('div'); el.className = 'dmg-num ' + cls; el.textContent = text; root.appendChild(el);
      const v = apos(px + (Math.random() - .5) * 16, py + (Math.random() - .5) * 10, (opts.height || (opts.boss ? 2.4 : 2.05)) + ddy);
      damageNumberPool.push({ el, born: now, life: opts.life || (opts.crit ? 1250 : opts.heavy ? 1100 : 950), world: v, rise: rise || (opts.crit ? 80 : opts.heavy ? 66 : 52), drift: (Math.random() < .5 ? -1 : 1) * (14 + Math.random() * 22) + ddx, scale: opts.crit ? 1.15 : 1 });
    };
    if (amt > 0) mk((opts.crit ? '暴击 ' : opts.sneak ? '偷袭 ' : '') + '-' + amt, (opts.crit ? 'crit ' : opts.heavy ? 'heavy ' : '') + (opts.sneak ? 'sneak' : ''), 0, 0);
    if (shield > 0) mk('护盾 -' + shield, 'shield', 24, .18, 34);
    return true;
  }
  function updateDamageNumbers(state) {
    const root = document.getElementById('damageLayer'); if (!root) return;
    if (state.map !== 'apartment') { for (const d of damageNumberPool) { try { d.el.remove(); } catch (e) { __wdbg(e); } } damageNumberPool.length = 0; return; }
    const cam = engine.camera, now = performance.now();
    for (let i = damageNumberPool.length - 1; i >= 0; i--) {
      const d = damageNumberPool[i], age = now - d.born, t = age / d.life;
      if (t >= 1) { try { d.el.remove(); } catch (e) { __wdbg(e); } damageNumberPool.splice(i, 1); continue; }
      const v = damageVec.copy(d.world).project(cam);
      if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1.2 || Math.abs(v.y) > 1.2) { d.el.style.opacity = '0'; continue; }
      const left = (v.x * .5 + .5) * 100 + d.drift * t / W * 100;
      const top = (-v.y * .5 + .5) * 100 - d.rise * (1 - Math.pow(1 - t, 2)) / H * 100;
      d.el.style.left = left.toFixed(3) + '%'; d.el.style.top = top.toFixed(3) + '%';
      d.el.style.opacity = (t < .1 ? t / .1 : 1 - Math.pow(Math.max(0, (t - .58) / .42), 2)).toFixed(3);
      const sc = d.scale * (1 + .32 * Math.max(0, 1 - age / 110));
      d.el.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(3)}) rotate(${(d.drift * .25 * t).toFixed(2)}deg)`;
    }
  }
  function updateEnemyLabels(state, runtime) {
    const root = document.getElementById('enemyLabels'); if (!root) return;
    const wr = window.__WMRS__;
    if (state.map !== 'apartment' || (runtime && runtime.dying) || (wr && wr.ui && (wr.ui.modal || (wr.ui.screen !== 'playing' && wr.ui.screen !== 'dialog')))) { root.style.display = 'none'; return; }
    root.style.display = 'block';
    const cam = engine.camera;
    labelSeen.clear(); labelList.length = 0;
    const src = runtime.enemies || [];
    for (let i = 0; i < src.length; i++) labelList.push(src[i]);
    if (runtime.tvWraith && !runtime.tvWraith.dead && runtime.tvGhost) labelList.push(runtime.tvWraith);
    for (const e of labelList) {
      if (!e || e.dead) continue;
      let wx, wz, wy;
      if (e.def === D.ENEMY_MAP.tv_wraith && runtime.tvGhost) { const q = apos(runtime.tvGhost.x, runtime.tvGhost.y, 2.2); wx = q.x; wy = q.y; wz = q.z; }
      else { const def = e.def || {}; const h = (e.defId === 'ku' || e.defId === 'yingyue') ? 1.45 : (e.boss ? 2.45 : 2.08); const q = apos(e.x, e.y, h); wx = q.x; wy = q.y; wz = q.z; }
      const v = labelVec.set(wx, wy, wz).project(cam);
      if (v.z < -1 || v.z > 1 || Math.abs(v.x) > 1.18 || Math.abs(v.y) > 1.15) { const old = enemyLabelPool.get(e.uid); if (old) old.el.style.display = 'none'; continue; }
      let rec = enemyLabelPool.get(e.uid);
      if (!rec) {
        const el = document.createElement('div'); el.className = 'enemy-label';
        el.innerHTML = '<span class="el-name"></span><div class="el-hp"><i></i></div><span class="el-hpnum"></span><div class="el-shield"><i></i></div><div class="el-state"></div>';
        root.appendChild(el);
        // DOM 引用缓存一次，之后每帧不再 querySelector（怪物多时省下大量 DOM 查找）
        rec = { el, name: el.querySelector('.el-name'), hp: el.querySelector('.el-hp i'), hpNum: el.querySelector('.el-hpnum'), shRow: el.querySelector('.el-shield'), shBar: el.querySelector('.el-shield i'), st: el.querySelector('.el-state'), nm: '', num: '', state: '' };
        enemyLabelPool.set(e.uid, rec);
      }
      const el = rec.el;
      el.style.display = 'flex'; el.style.left = ((v.x * .5 + .5) * 100).toFixed(2) + '%'; el.style.top = ((-v.y * .5 + .5) * 100).toFixed(2) + '%';
      const specter = e.def && e.def.category === 'specter';
      el.classList.toggle('specter', !!specter); el.classList.toggle('alien', !specter);
      const nm = (e.name || (e.def && e.def.name) || '异常') + (e.boss ? ' · BOSS' : e.elite ? ' · 精英' : '');
      if (rec.nm !== nm) { rec.nm = nm; rec.name.textContent = nm; }
      rec.hp.style.width = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100)).toFixed(1) + '%';
      const num = Math.max(0, Math.ceil(e.hp)) + ' / ' + Math.max(1, Math.ceil(e.maxHp));
      if (rec.num !== num) { rec.num = num; rec.hpNum.textContent = num; }
      const sh = e.shield || 0, msh = e.maxShield || 0, shOn = msh > 0 ? 'block' : 'none';
      if (rec.shRow.style.display !== shOn) rec.shRow.style.display = shOn;
      if (msh > 0) rec.shBar.style.width = Math.max(0, Math.min(100, sh / msh * 100)).toFixed(1) + '%';
      let st = '游荡'; if (e.alerted) st = e.state === 'telegraph' ? '蓄力攻击' : e.state === 'recover' ? '收招' : e.state === 'stagger' ? '硬直' : '追击';
      if (rec.state !== st) { rec.state = st; rec.st.textContent = st; }
      labelSeen.add(e.uid);
    }
    for (const [uid, rec] of enemyLabelPool) { if (!labelSeen.has(uid)) { rec.el.remove(); enemyLabelPool.delete(uid); } }
  }
  // 清理旧标签池，避免切换地图后残留

  function render(state, runtime, sec, dt) {
    if (!engine.renderer) return;
    const map = state.map;
    try {
      if (map === 'indoor') {
        const want = state.indoorId || 'home';
        if (!window.Game3DIndoor) window.Game3DIndoor = { currentId: null };
        if (window.Game3DIndoor.currentId !== want) { window.Game3DIndoor.currentId = want; if (engine.built.indoor) { try { engine.scene.remove(engine.built.indoor.group); } catch (e) { __wdbg(e); } delete engine.built.indoor; } engine.currentMap = null; }
      }
      if (map !== engine.currentMap) {
        ensureBuilt(map); applyCameraLighting(map);
        // 只为当前地图保留场景树节点：其余地图整组从 scene 摧出，three 每帧不再遍历、裁剪它们上万个对象
        for (const k in engine.built) {
          const gr = engine.built[k].group, on = k === map;
          if (on) { if (gr.parent !== engine.scene) engine.scene.add(gr); gr.visible = true; }
          else { gr.visible = false; if (gr.parent === engine.scene) engine.scene.remove(gr); }
        }
        engine.currentMap = map;
        quality.quietUntil = performance.now() + 2500; quality.slowN = 0; quality.fastN = 0;
      }
      setCameraFromState(state, runtime, sec);
      update(sec, state, runtime, dt || 0.016);
      engine.renderer.render(engine.scene, engine.camera);
      engine.debug.frames++; engine.debug.calls = engine.renderer.info.render.calls;
      tuneResolution();
    } catch (e) { console.error('3D 渲染错误', e); engine.error = e; }
  }

  function worldPos(map, x, y, h) { return map === 'apartment' ? apos(x, y, h) : map === 'indoor' ? ipos(x, y, h) : rpos(x, y, h); }
  function enterIndoor(id) { if (!window.Game3DIndoor) window.Game3DIndoor = { currentId: null }; window.Game3DIndoor.currentId = id || 'home'; if (engine.built.indoor) { try { engine.scene.remove(engine.built.indoor.group); } catch (e) { __wdbg(e); } delete engine.built.indoor; } if (engine.currentMap === 'indoor') engine.currentMap = null; }

  function getRealDynamics() { try { const b = engine.built && engine.built.realworld; return b && b.getDynamics ? b.getDynamics() : { traffic: [], peds: [] }; } catch (e) { return { traffic: [], peds: [] }; } }
  window.Game3D = { init, render, worldPos, aptElevAt, engine, loadAvatarGltf, tryEmbeddedAvatar, getRealDynamics, enterIndoor, spawnDamageNumber, captureShare,
    get info() { const rt = engine.runtime; return { three: THREE.REVISION, map: engine.currentMap, calls: engine.debug.calls, frames: engine.debug.frames, error: engine.error ? String(engine.error) : null, floor: engine.currentFloor, viewMode: rt ? rt.viewMode : 'first', thirdPerson: !!engine.thirdPerson, cam3p: rt && rt.cam3p ? Object.assign({}, rt.cam3p) : null, selfVisible: !!(selfGroup && selfGroup.visible), quality: { scale: +quality.scale.toFixed(2), cap: +quality.cap.toFixed(2), ema: +quality.ema.toFixed(1), ratio: engine.renderer ? +engine.renderer.getPixelRatio().toFixed(3) : 0 } }; } };

  // 供公寓生成器使用的工具箱
  window.Game3DKit = {
    THREE, lam, bas, phong, lamTrans, box, cyl, sph, plane, floorPlane, boxGeo, cylGeo, sphGeo, canvasTex, grain, relief, clad, moldings, mulberry, hash, floorMat, signMesh, signTexture, textTex: signTexture,
    glowSprite, makeMarker, makePerson, buildInteractMarkers, buildEchoMarkers, colors,
    APT_S, APT_H, APT_WALL_H, APT_EYE, RW_S, RW_EYE, W, H,
    apos, fp, rpos, ipos, aptElevAt, aptZone, rwX, rwZ, clamp
  };
})();
