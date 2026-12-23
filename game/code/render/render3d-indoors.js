/* ============================================================
   融合版 · 表世界建筑室内 3D 场景（1200×800 像素 = 30m×20m）
   每个房屋/场站通过 D.INTERIORS[id] 取同一套坐标模板：
   第一人称可自由行走、真实碰撞、可近距离使用的玩法热点（试镜机、举升机、终端、病床、档案架…）。
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：770 行 · 分区 0 · 小节 5 · 函数 2
   ── 小节 ──────────────────────────────────────────────────────
   家具与场景物件辅助 136 · 精装修辅助：随机种子、地毯、壁画、吊灯、吊扇、窗帘、挂钟、落地灯 247 · 各类型室内布置（按 colliders 对应固定家具） 369
   精装修 I：护墙板、腰线、顶角线、窗饰、挂画、挂钟与入口落尘区 373 · 精装修 II：各房型专属陈设、灯具、气氛与可动细节 495
   ── 函数 ──────────────────────────────────────────────────────
   ipos 21 · window.Game3DIndoor 22
   <<CODE-MAP */
(function () {
  'use strict';
  // 被忽略的错误统一走这里（见 core/debug.js）：默认只进内存环形缓冲，WMRSDebug.enable(true) 后才会打印
  const __wdbg = window.WMRSDebug ? window.WMRSDebug.catcher('render/render3d-indoors') : function () {};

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
    const dyn = { markers: [], glows: [], hotspotDefs: I.hotspots.slice(), hotspots: I.hotspots.slice(), lights: [], spinners: [], clocks: [], effects: [], title: I.title, type: I.type };
    // —— 室内 NPC（BUILD 4.9）：居民/店员站在各自柜台旁，按 E「和XX聊聊」即打开对应经营面板 ——
    // 玩家自己的出租屋老家不安排任何 NPC（也不留 npc 热点），其它房屋/店铺照常安排
    if (id === 'home') {
      I.hotspots = (I.hotspots || []).filter(h => !h.npc);
      dyn.hotspots = I.hotspots.slice(); dyn.hotspotDefs = I.hotspots.slice();
    }
    if (id !== 'home' && window.Game3DBuilders && window.Game3DBuilders.cityPerson && (I.hotspots || []).some(h => h.panel)) {
      const PANEL_META = {
        estate: { role: '房东', greet: '房子的事归我管——置业、家具改造都进来看看？' },
        dayplan: { role: '屋里人', greet: '今天要办的事都在这儿了，一起过一遍？' },
        'shop-store': { role: '店长', greet: '欢迎光临！开店、进货、招人立项的事找我。' },
        archive: { role: '档案管理员', greet: '档案都在架上，要整理哪一份？' },
        bestiary: { role: '资料员', greet: '怪物资料我整理好了，要翻翻看吗？' },
        vehicle: { role: '车行技师', greet: '车的事交给我，加油、维修、快速通勤都行。' },
        research: { role: '研发主管', greet: '立项研发正缺人手，来看看进度？' },
        career: { role: '剧场经理', greet: '试镜和演出安排都在这儿，聊聊？' }
      };
      const staffTypes = { home: ['居民', 0x7a6a5a], apartment: ['居民', 0x6f7b86], villa: ['管家', 0x5a5148], cafe: ['店员', 0x8a5f43], shop: ['店员', 0x4a6b77], clinic: ['护士', 0xdfe6e8], archive: ['管理员', 0x5f6b5a], office: ['前台', 0x46586a], school: ['老师', 0x55606f], theater: ['场务', 0x23252b], studio: ['助理', 0x2e3036], lab: ['研究员', 0xe8eef0], warehouse: ['理货员', 0x5a6470], station: ['站务员', 0x35506b], garage: ['技师', 0x3a4148] };
      const seenPanels = new Set();
      const staff = (I.hotspots || []).filter(h => h.panel && !h.npc && !seenPanels.has(h.panel) && seenPanels.add(h.panel));
      staff.forEach((h, idx) => {
        const meta = PANEL_META[h.panel]; if (!meta) return;
        const sid = id + '_staff_' + h.panel;
        const existingStaff = (I.hotspots || []).find(x => x.id === sid);
        // 站位：热点侧面让开柜台，越界则换边/换轴，始终夹在房间内
        let nx = h.x + (idx % 2 === 0 ? 76 : -76), ny = h.y;
        if (nx < 90 || nx > 1110) nx = h.x + (idx % 2 === 0 ? -76 : 76);
        if (nx < 90 || nx > 1110) { nx = h.x; ny = h.y + (idx % 2 === 0 ? 76 : -76); }
        nx = Math.max(90, Math.min(1110, nx)); ny = Math.max(90, Math.min(710, ny));
        let seed = 7; for (const ch of String(id)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
        seed = (seed ^ (h.panel.charCodeAt(0) * 2654435761 + idx * 97 + 13)) >>> 0;
        const kind = staffTypes[I.type] || staffTypes.shop;
        const look = { noExtras: true, age: ['home', 'apartment', 'villa'].includes(I.type) ? undefined : 'adult' };
        const person = window.Game3DBuilders.cityPerson(kind[1], 0x2c3138, seed, look);
        person.position.copy(ipos(nx, ny, 0));
        person.rotation.y = Math.atan2(h.x - nx, h.y - ny); // 面向柜台
        g.add(person);
        if (!existingStaff) { I.hotspots.push({ id: sid, x: nx, y: ny, r: 78, label: '和' + meta.role + '聊聊', action: 'panel', panel: h.panel, npc: true, role: meta.role, greet: meta.greet }); dyn.hotspots.push(I.hotspots[I.hotspots.length - 1]); }
        if (!dyn.townfolk) dyn.townfolk = [];
        dyn.townfolk.push({ obj: person, ph: (seed % 1000) / 1000 * 6.28 });
      });
    }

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
    const mainLight = new T.PointLight(pal.accent, 1.15, 22, 2); mainLight.position.set(0, 2.65, -1.4); mainLight.userData.baseI = 1.15; g.add(mainLight); dyn.lights.push(mainLight);
    const fillLight = new T.PointLight(0xffd6aa, .45, 15, 2); fillLight.position.set(0, 2.2, 4.2); fillLight.userData.baseI = .45; g.add(fillLight); dyn.lights.push(fillLight);
    g.add(new T.HemisphereLight(0xf5e7d5, 0x4a3d34, .82));
    g.add(new T.AmbientLight(0xfff0df, .15));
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
      box(cg, .56, .1, .56, lam(col || 0x4b3b31), 0, .55, 0); box(cg, .5, .07, .5, lam(0x756252), 0, .61, 0);
      box(cg, .56, .68, .1, lam(col || 0x4b3b31), 0, .9, .25); box(cg, .44, .46, .055, lam(0x6f5a4b), 0, .93, .2);
      for (const s of [-1, 1]) { box(cg, .075, .055, .5, lam(col || 0x4b3b31), s * .3, .85, .02); box(cg, .065, .22, .065, lam(col || 0x4b3b31), s * .3, .74, .24); }
      for (const sx of [-.22, .22]) for (const sz of [-.22, .22]) box(cg, .07, .55, .07, lam(0x2c2520), sx, .27, sz);
      g.add(cg);
    }
    function shelf(px0, py0, px1, py1, h, col, variant) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, h, d, lam(col || 0x3b3028), x, h / 2, z);
      box(g, w + .16, .13, d + .12, lam(0x221b16), x, h + .035, z); // 顶檐
      box(g, w + .12, .14, d + .1, lam(0x241d18), x, .09, z);
      for (const sx of [-w * .44, w * .44]) box(g, w * .045, .11, d + .02, lam(0x9a805c), x + sx, Math.min(h - .04, 1.0), z + d * .48);
      const rows = Math.max(2, Math.round(h / 1.05));
      for (let r = 0; r < rows; r++) {
        const yy = .35 + r * (h - .45) / (rows - 1);
        box(g, w - .2, .07, d + .08, lam(0x231c17), x, yy - .3, z + d * .1);
        if (variant === 'books') for (let k = 0; k < 9; k++) { if ((k + r) % 4 === 3) continue; const bh = .28 + ((k * 3 + r) % 4) * .035; box(g, .145 + (k % 3) * .035, bh, .16, lam([0x8d4d40, 0x4e6270, 0x89734e, 0x5e6e55, 0xb6a78a, 0x73463f][(k + r) % 6]), x - w * .39 + k * (w - .32) / 8, yy - .225 + bh * .5, z + d * .18); if ((k + r) % 3 === 0) box(g, .11, .022, .165, lam(0xd7c59e), x - w * .39 + k * (w - .32) / 8, yy - .225 + bh * .78, z + d * .2); }
        else if (variant === 'goods') for (let k = 0; k < 6; k++) { const gw = .23 + ((k + r) % 3) * .045; box(g, gw, .24 + ((k + 2 * r) % 2) * .07, .26, lam([0xc19b6b, 0x8f5e51, 0x65777f, 0xc8b57f, 0xa15b4e][(k + r) % 5]), x - w * .36 + k * (w - .42) / 5, yy - .08, z + d * .12); box(g, gw * .55, .055, .03, lam(0xe6ddc4), x - w * .36 + k * (w - .42) / 5, yy - .06, z + d * .12 + .145); }
      }
    }
    function bed(px0, py0, px1, py1, sheetCol, frameCol) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      const fc = lam(frameCol || 0x3b2d25), sheet = lam(sheetCol || 0xd6c9b4), white = lam(0xeee6d8);
      for (const sx of [-w * .42, w * .42]) for (const sz of [-d * .42, d * .42]) box(g, .11, .22, .11, fc, x + sx, .11, z + sz);
      box(g, w, .26, d, fc, x, .34, z); box(g, w - .14, .2, d - .16, sheet, x, .57, z);
      box(g, w + .06, 1.15, .15, fc, x, .68, z - d * .5 + .02); box(g, w - .18, .76, .09, lam(0x65503e), x, .85, z - d * .5 + .08);
      box(g, w + .06, .58, .12, fc, x, .48, z + d * .5 - .02);
      for (const sx of [-w * .23, w * .23]) { box(g, w * .38, .14, .5, white, x + sx, .8, z - d * .33, .06); box(g, w * .28, .18, .46, lam(0xd9cdbb), x + sx, .82, z - d * .31, .06); }
      box(g, w - .25, .16, d * .55, lam(0x8b6753), x, .81, z + d * .17); box(g, w - .3, .045, .18, lam(0xd9bf9d), x, .91, z + d * .41);
      box(g, w - .25, .07, .16, lam(0x6d5040), x, .69, z + d * .45);
    }
    function counter(px0, py0, px1, py1, h, col, topCol) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w - .12, .16, d - .1, lam(0x1c1917), x, .08, z + .02);
      box(g, w, h - .18, d, lam(col || 0x4b382c), x, h / 2 + .06, z); box(g, w + .22, .12, d + .22, lam(topCol || 0x8f6d4d), x, h + .06, z);
      box(g, w, .12, .07, lam(topCol || 0x8f6d4d), x, h - .05, z + d * .5 + .015);
      const n = Math.max(2, Math.min(4, Math.round(w / .9)));
      for (let k = 0; k < n; k++) { const sx = -w * .42 + k * w * .84 / Math.max(1, n - 1); if (w > .95) { box(g, w * .7 / n, h * .32, .045, lam(0x5e4b3d), x + sx, h * .62, z + d * .5 + .02); box(g, .24, .055, .055, lam(0xc6a36a), x + sx, h * .62, z + d * .5 + .055); } }
      if (w > 3.2) { box(g, w * .3, h * .36, .05, lam(0x2e2a27), x + w * .25, h * .56, z + d * .5 + .02); for (let k = 0; k < 4; k++) box(g, w * .24, .03, .06, lam(0x9a9d98), x + w * .25, h * .67 - k * h * .075, z + d * .5 + .055); }
    }
    function monitor(xPx, yPx, zPx, yM, wPx, col) {
      const x = X(xPx), z = Z(zPx), w = W(wPx), h = w * .56;
      box(g, .12, Math.max(.12, yM - h * .5 - .82), .12, lam(0x1a2024), x, (yM - h * .5 + .82) * .5, z - .04); box(g, w * .42, .055, .28, lam(0x1a2024), x, .845, z - .02);
      box(g, w + .07, h + .09, .11, lam(0x0c1115), x, yM, z); box(g, w, h, .045, lam(0x1d272d), x, yM, z + .07);
      const scr = box(g, w - .16, h - .16, .03, bas(col || 0x7dbac9), x, yM, z + .098);
      for (let k = 0; k < 4; k++) box(g, w * (.25 + (k % 3) * .12), .022, .035, bas(0xd7f1ef, { transparent: true, opacity: .43 }), x - w * .18 + (k % 2) * .1, yM + h * (.23 - k * .13), z + .12);
      const sp = glowSprite(col || 0x7dbac9, w * 1.6, .2); sp.position.set(x, yM, z + .18); g.add(sp); dyn.glows.push({ sp, base: .2, ph: (x + z) * .7 });
      return scr;
    }
    function crate(px0, py0, px1, py1, h, col) {
      const x = X((px0 + px1) / 2), z = Z((py0 + py1) / 2), w = W(px1 - px0), d = W(py1 - py0);
      box(g, w, h, d, lam(col || 0x765a42), x, h / 2, z); box(g, w + .08, .1, d + .08, lam(0x3c2a1e), x, h * .48, z);
      for (const sx of [-w * .38, w * .38]) box(g, .1, h, d + .1, lam(0x3c2a1e), x + sx, h / 2, z);
      for (const sx of [-w * .46, w * .46]) for (const sz of [-d * .46, d * .46]) box(g, .075, h + .025, .075, lam(0x9b9a8d), x + sx, h * .5, z + sz);
      box(g, w * .34, h * .22, .035, lam(0xddd0b3), x + w * .1, h * .66, z + d * .5 + .02); for (let k = 0; k < 2; k++) box(g, w * .24, .025, .04, lam(0x43382e), x + w * .1, h * .68 - k * h * .06, z + d * .5 + .045);
    }
    function simpleCar(cxPx, cyPx, col, scale) {
      const cg = new T.Group(); cg.position.set(X(cxPx), 0, Z(cyPx)); cg.scale.setScalar(scale || 1);
      const body = lam(col || 0xb34b42), dark = lam(0x1c252b), glass = new T.MeshPhongMaterial({ color: 0x284654, transparent: true, opacity: .82, shininess: 120 });
      box(cg, 4.2, .46, 1.86, body, 0, .68, 0); box(cg, 4.35, .16, 1.92, lam(0x1d2123), 0, .42, 0); // 车身与底盘
      box(cg, 1.2, .12, 1.76, body, 1.5, .92, 0); box(cg, 2.2, .5, 1.68, body, -.2, 1.23, 0); box(cg, 1.04, .13, 1.68, body, -1.28, .93, 0);
      box(cg, 2.05, .36, 1.72, glass, -.2, 1.29, 0); box(cg, .09, .38, 1.66, body, .84, 1.26, 0); box(cg, .085, .38, 1.66, body, -1.28, 1.26, 0);
      for (const s of [-1, 1]) { box(cg, .95, .1, .12, body, -.2, 1.45, s * .82); box(cg, .08, .42, .12, body, -.2, 1.24, s * .86); box(cg, 1.18, .08, .035, lam(0x3d4d52), -.2, 1.12, s * .855); box(cg, .18, .1, .12, lam(0x22282c), .78, 1.05, s * 1.02); box(cg, .22, .06, .04, lam(0xc8d1d0), -.35, .82, s * .945); } // 车门线/把手/后视镜
      for (const sx of [-1.34, 1.34]) for (const sz of [-.94, .94]) { const arch = box(cg, .9, .38, .08, lam(0x131719), sx, .55, sz); const w = cyl(cg, .392, .392, .25, lam(0x0e1215), sx, .4, sz, 18); w.rotation.x = Math.PI / 2; const rim = cyl(cg, .235, .235, .262, lam(0xaab5b7), sx, .4, sz, 14); rim.rotation.x = Math.PI / 2; const hub = cyl(cg, .075, .075, .268, lam(0x1d2528), sx, .4, sz, 10); hub.rotation.x = Math.PI / 2; }
      box(cg, .07, .26, 1.42, lam(0x151b1e), 2.14, .66, 0); for (let k = -2; k <= 2; k++) box(cg, .085, .035, .18, lam(0xb2bfc2), 2.19, .7, k * .24);
      box(cg, .07, .19, .42, bas(0xfff0c8), 2.15, .82, -.65); box(cg, .07, .19, .42, bas(0xfff0c8), 2.15, .82, .65);
      box(cg, .07, .17, .48, bas(0xcf453e), -2.12, .79, -.62); box(cg, .07, .17, .48, bas(0xcf453e), -2.12, .79, .62); box(cg, .06, .18, .54, lam(0xd0c8b0), 2.16, .48, 0); box(cg, .06, .18, .54, lam(0xd0c8b0), -2.15, .48, 0);
      box(cg, .42, .045, 1.15, lam(0x212a2f), -.35, 1.53, 0); box(cg, .04, .14, .04, lam(0x2e363b), -.66, 1.6, 0); // 天窗与天线
      for (const s of [-.65, .65]) { const gl = glowSprite(0xffefc0, 1.5, .35); gl.position.set(2.28, .82, s); cg.add(gl); dyn.glows.push({ sp: gl, base: .35, ph: s }); }
      box(cg, .12, .07, .24, lam(0x6d7577), -2.22, .33, -.45); // 排气
      g.add(cg); return cg;
    }
    function roundTable(cxPx, cyPx, rPx, col) {
      const x = X(cxPx), z = Z(cyPx);
      cyl(g, W(rPx), W(rPx), .1, lam(col || 0x5a4332), x, .82, z, 18); cyl(g, .09, .13, .8, lam(0x2e2520), x, .4, z, 8);
      cyl(g, .42, .48, .07, lam(0x2f2722), x, .035, z, 14); cyl(g, .32, .4, .07, lam(0xd2c5a2), x, .92, z, 14);
      // 两只茶杯、碟子、茶壶与桌花
      for (const [dx, dz] of [[.55, -.2], [-.48, .3]]) { cyl(g, .085, .07, .02, lam(0xe4dccf), x + dx, .965, z + dz, 12); cyl(g, .055, .045, .075, lam(0xece5da), x + dx, 1.02, z + dz, 12); cyl(g, .04, .04, .012, lam(0x6d4a35), x + dx, 1.061, z + dz, 10); }
      sph(g, .14, lam(0x8b5a45), x - .05, 1.04, z - .05, 1.1, .85, 1.1); cyl(g, .04, .055, .14, lam(0x8b5a45), x - .05, 1.14, z - .05, 8); cyl(g, .012, .015, .2, lam(0x6d4a35), x - .24, 1.05, z - .05, 6).rotation.z = 1.15;
      cyl(g, .055, .07, .11, lam(0x9d8a70), x + .02, 1.03, z + .34, 10); for (let k = 0; k < 5; k++) sph(g, .045, lam(k % 2 ? 0xdba683 : 0xc97f70), x + .02 + Math.cos(k * 1.26) * .06, 1.13 + (k % 2) * .05, z + .34 + Math.sin(k * 1.26) * .06, 1, 1, 1);
    }
    function plant(xPx, yPx) {
      const x = X(xPx), z = Z(yPx), pp = new T.Group(); pp.position.set(x, 0, z); g.add(pp);
      cyl(pp, .37, .44, .06, lam(0x3e342e), 0, .025, .02, 16); cyl(pp, .3, .4, .46, lam(0x6e5847), 0, .25, 0, 16); cyl(pp, .33, .34, .085, lam(0x7b6551), 0, .5, 0, 16); cyl(pp, .29, .29, .035, lam(0x30251d), 0, .55, 0, 16);
      for (let k = 0; k < 7; k++) { const a = k * 2.4, len = .42 + (k % 3) * .13; const st = cyl(pp, .018, .028, len, lam(0x3d573a), Math.cos(a) * .16, .58 + len * .42, Math.sin(a) * .16, 6); st.rotation.z = Math.cos(a) * .35; st.rotation.x = -Math.sin(a) * .35; }
      for (let i = 0; i < 9; i++) { const a = i * 1.47, r = .18 + (i % 3) * .1, h = .82 + (i % 4) * .16; const leaf = sph(pp, .22 + (i % 2) * .06, lam([0x3c6548, 0x4f7a56, 0x587f54, 0x365b43][i % 4]), Math.cos(a) * r, h, Math.sin(a) * r, 1.25, .38, .8); leaf.rotation.y = -a; leaf.rotation.z = Math.sin(a) * .5; }
    }
    function cameraUnit(xPx, yPx, col) {
      const cg = new T.Group(); cg.position.set(X(xPx), 0, Z(yPx));
      for (let i = 0; i < 3; i++) { const leg = cyl(cg, .035, .04, 1.35, lam(0x232a2e), Math.cos(i * 2.09) * .3, .62, Math.sin(i * 2.09) * .3, 6); leg.rotation.z = Math.cos(i * 2.09) * .32; leg.rotation.x = -Math.sin(i * 2.09) * .32; }
      box(cg, .55, .36, .82, lam(0x1c2328), 0, 1.46, 0); box(cg, .4, .06, .65, lam(0x30393f), 0, 1.66, .02); box(cg, .26, .26, .34, lam(0x0f1418), 0, 1.46, .55); cyl(cg, .15, .19, .2, lam(0x262f35), 0, 1.46, .78, 12); cyl(cg, .165, .165, .055, lam(0x090d10), 0, 1.46, .9, 12);
      box(cg, .2, .14, .04, lam(0x080b0d), .0, 1.46, -.43); box(cg, .16, .1, .03, bas(0x82d3e1), .0, 1.46, -.455); cyl(cg, .02, .02, .24, lam(0x151b1f), .0, 1.68, .02, 6);
      const rec = sph(cg, .07, bas(0xff5c54), .2, 1.56, .1); const sp = glowSprite(col || 0xffc880, 1.4, .4); sp.position.set(0, 1.55, .5); cg.add(sp);
      box(cg, .035, .025, .95, lam(0x1a1f22), .25, .025, -.45, .45); box(cg, .035, .025, .8, lam(0x1a1f22), -.28, .025, -.3, -.5);
      g.add(cg); return cg;
    }
    function paintFloorMat(px, py, wpx, dpx, color, op) {
      floorPlane(g, W(wpx), W(dpx), lam(color, { transparent: true, opacity: op || .8 }), X(px), .012, Z(py));
      const edge = lam(0xd1b37f, { transparent: true, opacity: .55 }); const w = W(wpx), d = W(dpx), x = X(px), z = Z(py);
      for (const s of [-1, 1]) { floorPlane(g, w - .12, .055, edge, x, .016, z + s * (d * .5 - .15)); floorPlane(g, .055, d - .28, edge, x + s * (w * .5 - .15), .016, z); }
    }

    // ---------- 精装修辅助：随机种子、地毯、壁画、吊灯、吊扇、窗帘、挂钟、落地灯 ----------
    let rndSeed = 0; for (let i = 0; i < id.length; i++) rndSeed = (rndSeed * 31 + id.charCodeAt(i)) >>> 0;
    function rnd() { rndSeed = (rndSeed * 1664525 + 1013904223) >>> 0; return rndSeed / 4294967296; }
    const warmish = ['home', 'villa', 'cafe', 'archive', 'shop', 'theater', 'station'].includes(I.type);
    const artCache = {};
    function artTexture(serial, warm) {
      const key = (serial % 10) + ':' + (warm ? 1 : 0); if (artCache[key]) return artCache[key];
      const mode = serial % 5;
      const tex = K.canvasTex(320, 210, (c, w, h) => {
        if (mode === 0) {
          const g0 = c.createLinearGradient(0, 0, 0, h); g0.addColorStop(0, warm ? '#c68d63' : '#728d9f'); g0.addColorStop(.58, warm ? '#e2c69d' : '#c8c6b7'); g0.addColorStop(1, '#49494a'); c.fillStyle = g0; c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(255,232,178,.9)'; c.beginPath(); c.arc(w * (.25 + (serial % 4) * .14), h * .32, 24, 0, 7); c.fill();
          for (let k = 0; k < 4; k++) { c.fillStyle = ['#35464d', '#4e5d61', '#6e6b62', '#8b8071'][k]; c.beginPath(); c.moveTo(-20, h); c.lineTo(w * (.12 + k * .25), h * (.56 - (k % 2) * .13)); c.lineTo(w * (.6 + k * .16), h); c.fill(); }
        } else if (mode === 1) {
          c.fillStyle = warm ? '#412d24' : '#252f38'; c.fillRect(0, 0, w, h); c.fillStyle = warm ? '#906647' : '#546977'; c.fillRect(16, 16, w - 32, h - 32);
          c.fillStyle = '#1e1c20'; c.beginPath(); c.ellipse(w * .5, h * .42, w * .115, h * .17, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(w * .5, h * .98, w * .27, h * .37, 0, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,228,180,.18)'; c.fillRect(w * .15, 25, w * .025, h - 50);
        } else if (mode === 2) {
          const cols = ['#bd5d4a', '#d6b067', '#4b6f83', '#e6dcc2', '#31343b']; c.fillStyle = cols[serial % 5]; c.fillRect(0, 0, w, h); c.fillStyle = cols[(serial + 1) % 5]; c.beginPath(); c.arc(w * .65, h * .42, h * .25, 0, 7); c.fill(); c.fillStyle = cols[(serial + 2) % 5]; c.fillRect(w * .1, h * .1, w * .23, h * .72); c.fillStyle = '#1d1f24'; c.fillRect(w * .1, h * .84, w * .7, 7); c.fillStyle = '#f0e4ca'; c.fillRect(w * .12, h * .88, w * .34, 4);
        } else if (mode === 3) {
          c.fillStyle = '#27211f'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a4a36'; c.fillRect(0, h * .76, w, h * .24); c.fillStyle = '#be9860'; c.beginPath(); c.ellipse(w * .53, h * .61, w * .115, h * .22, 0, 0, 7); c.fill(); c.fillStyle = '#884e3e'; c.beginPath(); c.ellipse(w * .4, h * .46, w * .045, h * .07, 0, 0, 7); c.fill();
          for (let k = 0; k < 6; k++) { c.strokeStyle = ['#66794f', '#4c684f', '#89935e'][k % 3]; c.lineWidth = 4; c.beginPath(); c.moveTo(w * .53, h * .44); c.quadraticCurveTo(w * (.28 + k * .09), h * .1, w * (.16 + k * .14), h * (.14 + (k % 3) * .07)); c.stroke(); }
        } else {
          c.fillStyle = '#d8cbae'; c.fillRect(0, 0, w, h); c.strokeStyle = '#81745d'; c.lineWidth = 2; for (let k = 0; k < 5; k++) c.strokeRect(22 + k * 11, 20 + k * 8, (w - 66) * .68, (h - 52) * .72);
          c.fillStyle = '#a84c42'; c.beginPath(); c.arc(w * .71, h * .42, 17, 0, 7); c.fill(); c.fillStyle = '#453d33'; for (let k = 0; k < 4; k++) c.fillRect(38, 40 + k * 23, 122 - k * 16, 5);
        }
        c.strokeStyle = 'rgba(16,12,9,.4)'; c.lineWidth = 2; c.strokeRect(1, 1, w - 2, h - 2);
      }); tex.needsUpdate = true; artCache[key] = tex; return tex;
    }
    function hangArt(side, along, yM, wM, hM, serial, frameCol, warm) {
      const gp = new T.Group(); let px, pz, ry;
      if (side === 'north') { px = along; pz = Z(80) + .13; ry = 0; }
      else if (side === 'south') { px = along; pz = Z(734) - .04; ry = Math.PI; }
      else if (side === 'east') { px = X(1118) - .01; pz = along; ry = -Math.PI / 2; }
      else { px = X(82); pz = along; ry = Math.PI / 2; }
      gp.position.set(px, yM, pz); gp.rotation.y = ry; g.add(gp);
      box(gp, wM + .18, hM + .18, .065, lam(frameCol || 0x493425), 0, 0, -.04); box(gp, wM + .28, hM + .28, .035, lam(0xa58552), 0, 0, -.075);
      const pl = new T.Mesh(new T.PlaneGeometry(wM, hM), new T.MeshBasicMaterial({ map: artTexture(serial, warm === undefined ? warmish : warm) })); pl.position.z = .012; gp.add(pl);
      const sp = glowSprite(0xffdfae, Math.max(wM, hM) * 2.0, .11); sp.position.z = .12; gp.add(sp); dyn.glows.push({ sp, base: .11, ph: serial });
      return gp;
    }
    function pendant(mx, mz, color, opts) {
      opts = opts || {}; const gp = new T.Group(); gp.position.set(mx, 3.02, mz); g.add(gp);
      const drop = opts.drop || .55, style = opts.style || 'shade', shadeCol = opts.shade || pal.trim; let bulbY;
      cyl(gp, .012, .018, drop, lam(0x1f1b18), 0, -drop / 2, 0, 6); cyl(gp, .12, .15, .035, lam(0x1f1d1b), 0, -.02, 0, 12);
      if (style === 'globe') {
        cyl(gp, .1, .13, .09, lam(0x3e352c), 0, -drop - .03, 0, 12);
        sph(gp, opts.r || .19, new T.MeshLambertMaterial({ color: 0xfff0d0, emissive: new T.Color(color).multiplyScalar(.42).getHex(), transparent: true, opacity: .9 }), 0, -drop - .2, 0, 1, 1.08, 1);
        bulbY = -drop - .2;
      } else {
        const industrial = style === 'industrial';
        cyl(gp, industrial ? .08 : .1, industrial ? .27 : .31, industrial ? .25 : .32, lam(shadeCol), 0, -drop - (industrial ? .13 : .17), 0, 16);
        cyl(gp, .28, .32, .028, lam(0x9a7c52), 0, -drop - (industrial ? .265 : .34), 0, 16);
        sph(gp, .068, bas(color), 0, -drop - .36, 0, 1, 1.15, 1); bulbY = -drop - .36;
      }
      const sp = glowSprite(color, opts.size || 2.2, opts.opacity || .43); sp.position.set(0, bulbY, 0); gp.add(sp); dyn.glows.push({ sp, base: opts.opacity || .43, ph: rnd() * 6.28 });
      if (opts.light) { const l = new T.PointLight(color, opts.light, opts.dist || 10, 2); l.position.set(mx, bulbY, mz); g.add(l); l.userData.baseI = opts.light; dyn.lights.push(l); }
      return gp;
    }
    function ceilingFan(mx, mz, color) {
      const gp = new T.Group(); gp.position.set(mx, 2.84, mz); g.add(gp);
      cyl(gp, .025, .032, .28, lam(0x2b2520), 0, .16, 0, 8); cyl(gp, .16, .175, .13, lam(0x49413a), 0, .015, 0, 14); cyl(gp, .1, .125, .06, lam(0x967e59), 0, -.07, 0, 14);
      const spin = new T.Group(); gp.add(spin);
      for (let k = 0; k < 4; k++) { const b = new T.Group(); b.rotation.y = k * Math.PI / 2; box(b, .86, .038, .19, lam(0x5d4a39), .53, 0, 0); box(b, .2, .034, .06, lam(0x8e7b62), .13, 0, 0); spin.add(b); }
      const gl = glowSprite(color || 0xffd39a, 1.2, .28); gl.position.set(0, -.15, 0); gp.add(gl); dyn.glows.push({ sp: gl, base: .28, ph: mx + mz });
      dyn.spinners.push({ obj: spin, speed: .75 + rnd() * .45, ph: rnd() * 6.28 }); return gp;
    }
    function chandelier(mx, mz, color, radius) {
      const R = radius || .62, gp = new T.Group(); gp.position.set(mx, 2.96, mz); g.add(gp);
      cyl(gp, .022, .032, .36, lam(0x32281f), 0, -.17, 0, 8); cyl(gp, .075, .095, .55, lam(0x85673d), 0, -.42, 0, 10);
      const ring = new T.Mesh(new T.TorusGeometry(R, .042, 8, 24), lam(0x9d7a47)); ring.rotation.x = Math.PI / 2; ring.position.y = -.5; gp.add(ring);
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, bx = Math.cos(a) * R, bz = Math.sin(a) * R;
        cyl(gp, .028, .036, .24, lam(0xe6d5ad), bx, -.36, bz, 8); sph(gp, .05, bas(0xffe3a5), bx, -.22, bz, 1, 1.5, .75);
        const sp = glowSprite(color || 0xffcf8f, .95, .4); sp.position.set(bx, -.22, bz); gp.add(sp); dyn.glows.push({ sp, base: .4, ph: k * 1.3 });
        for (let j = 0; j < 2; j++) sph(gp, .035, new T.MeshPhongMaterial({ color: 0xcfe8ee, transparent: true, opacity: .6, shininess: 120 }), bx * (.9 + j * .13), -.5 - j * .12, bz * (.9 + j * .13), .55, 1.9, .55);
      }
      const l = new T.PointLight(color || 0xffcf8f, 1.05, 13, 2); l.position.set(mx, 2.36, mz); g.add(l); l.userData.baseI = 1.05; dyn.lights.push(l); return gp;
    }
    function curtains(xM, style, col, width) {
      const Wd = width || 2.86, z = Z(80) + .16, top = 2.78, bottom = .8, gp = new T.Group(); gp.position.set(xM, 0, z); g.add(gp);
      box(gp, Wd + .3, .085, .12, lam(0x6b5238), 0, top + .05, .05); for (const s of [-1, 1]) sph(gp, .085, lam(0xb9995e), s * (Wd / 2 + .16), top + .05, .06);
      if (style === 'blinds') {
        for (let k = 0; k < 9; k++) { const sl = box(gp, Wd - .16, .036, .09, lam(col || 0xc8baa0), 0, top - .09 - k * .2, .03); sl.rotation.x = .18; }
        for (const s of [-.35, .35]) box(gp, .045, top - bottom, .075, lam(0x97866a), Wd * s, (top + bottom) / 2, .04);
        cyl(gp, .012, .012, .46, lam(0xb9a16e), Wd * .52, 1.75, .1, 6); return;
      }
      const cc = lam(col || 0x8b6b53);
      for (const s of [-1, 1]) {
        const cx = s * (Wd / 2 - .04);
        for (let k = 0; k < 5; k++) { const f = cyl(gp, .032, .09, (top - bottom) - .06, cc, cx + s * k * .037, (top + bottom) / 2, .06 + (k % 2) * .035, 7); f.scale.z = .62; }
        box(gp, .05, .2, .06, lam(0xc19c60), cx + s * .15, 1.58, .16); const tail = cyl(gp, .028, .09, .82, cc, cx + s * .19, 1.15, .12, 7); tail.rotation.z = s * .12;
      }
      box(gp, Wd + .04, .3, .11, cc, 0, top - .15, .085);
      for (let k = 0; k < 7; k++) sph(gp, .115, cc, -Wd * .47 + k * Wd * .94 / 6, top - .28, .105, 1.45, .82, .5);
    }
    function floorLamp(mx, mz, color) {
      const gp = new T.Group(); gp.position.set(mx, 0, mz); g.add(gp);
      cyl(gp, .19, .24, .06, lam(0x342921), 0, .03, 0, 16); cyl(gp, .028, .04, 1.48, lam(0x4d3b2e), 0, .78, 0, 8); cyl(gp, .06, .075, .06, lam(0x9f8359), 0, 1.54, 0, 10);
      const shade = cyl(gp, .2, .38, .4, lam(0xe7cfaa, { transparent: true, opacity: .92 }), 0, 1.73, 0, 18); const sp = glowSprite(color || 0xffcb88, 2.2, .42); sp.position.set(0, 1.7, 0); gp.add(sp); dyn.glows.push({ sp, base: .42, ph: mx + mz });
      const l = new T.PointLight(color || 0xffcb88, .48, 7, 2); l.position.set(mx, 1.66, mz); l.userData.baseI = .48; g.add(l); dyn.lights.push(l); return gp;
    }
    function wallClock(side, along, y, radius) {
      const R = radius || .27, gp = new T.Group(); let px, pz, ry;
      if (side === 'north') { px = along; pz = Z(80) + .19; ry = 0; } else if (side === 'south') { px = along; pz = Z(734) - .05; ry = Math.PI; }
      else if (side === 'east') { px = X(1118) - .02; pz = along; ry = -Math.PI / 2; } else { px = X(82); pz = along; ry = Math.PI / 2; }
      gp.position.set(px, y, pz); gp.rotation.y = ry; g.add(gp);
      const bezel = cyl(gp, R + .04, R + .04, .07, lam(0x4a3525), 0, 0, -.025, 26); bezel.rotation.x = Math.PI / 2; const face = cyl(gp, R, R, .05, lam(0xe8dbbf), 0, 0, .015, 26); face.rotation.x = Math.PI / 2;
      for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; box(gp, k % 3 ? .018 : .03, k % 3 ? .045 : .08, .016, lam(0x3c2e23), Math.sin(a) * R * .8, Math.cos(a) * R * .8, .052, 0, 0, -a); }
      const hands = new T.Group(); hands.position.z = .06; gp.add(hands); box(hands, .022, R * .56, .022, lam(0x28211d), 0, R * .24, 0); box(hands, .02, R * .42, .02, lam(0x3b2e25), R * .15, 0, .005, 0, 0, -1.05);
      const secPivot = new T.Group(); secPivot.position.z = .068; gp.add(secPivot); box(secPivot, .012, R * .68, .015, lam(0x92352f), 0, R * .25, 0); dyn.clocks.push({ hand: secPivot, cx: 0, cy: 0, len: R * .66 });
      return gp;
    }
    function hangingBulbs(mx, width, color, count, arch) {
      const n = count || 11; for (let k = 0; k < n; k++) { const t = n === 1 ? 0 : k / (n - 1), x = mx - width / 2 + t * width, sag = Math.sin(t * Math.PI) * (arch || .32), yy = 2.78 - sag; cyl(g, .009, .009, .12, lam(0x211c18), x, yy - .04, Z(84) + .08, 5); const b = sph(g, .055, bas(color || 0xffc37a), x, yy - .14, Z(84) + .08, 1, 1.2, 1); if (k % 2 === 0) { const sp = glowSprite(color || 0xffc37a, .8, .34); sp.position.set(x, yy - .14, Z(84) + .1); g.add(sp); dyn.glows.push({ sp, base: .34, ph: k * 1.1 }); } }
    }
    function bookStack(mx, mz, baseY, n, cols) {
      for (let k = 0; k < (n || 3); k++) { const bw = .26 + ((k * 7) % 3) * .035, bh = .055 + (k % 2) * .015, bd = .35 - (k % 2) * .035; const b = box(g, bw, bh, bd, lam((cols || [0x884d3d, 0x4c6270, 0x9b8552, 0x5e6c50])[k % 4]), mx + (k % 2 ? .025 : -.02), (baseY || .92) + bh * .5 + k * .058, mz, (k % 2 ? .15 : -.08)); box(g, bw * .72, .012, bd * .82, lam(0xe2d5b6), mx + (k % 2 ? .025 : -.02), (baseY || .92) + bh + k * .058 + .002, mz + .006, (k % 2 ? .15 : -.08)); }
    }
    function mug(mx, mz, baseY, col) { cyl(g, .07, .058, .085, lam(col || 0xe5ddd0), mx, baseY + .044, mz, 12); cyl(g, .055, .055, .012, lam(0x4a2e22), mx, baseY + .088, mz, 12); const h = new T.Mesh(new T.TorusGeometry(.043, .012, 6, 12, Math.PI * 1.25), lam(col || 0xe5ddd0)); h.position.set(mx + .075, baseY + .046, mz); h.rotation.z = -.6; g.add(h); }
    function bottle(mx, mz, baseY, col) { cyl(g, .04, .052, .22, lam(col || 0x477365, { transparent: true, opacity: .8 }), mx, baseY + .11, mz, 10); cyl(g, .018, .026, .1, lam(col || 0x477365, { transparent: true, opacity: .8 }), mx, baseY + .27, mz, 8); cyl(g, .022, .022, .035, lam(0x302a24), mx, baseY + .335, mz, 8); }

    // ---------- 各类型室内布置（按 colliders 对应固定家具） ----------
    const C = I.colliders.map(rect);
    const type = I.type;

    // ---------- 精装修 I：护墙板、腰线、顶角线、窗饰、挂画、挂钟与入口落尘区 ----------
    const panelHex = new T.Color(pal.wall).lerp(new T.Color(pal.trim), .42).getHex(), panelMat = lam(panelHex);
    box(g, 26.3, .6, .055, panelMat, 0, .38, Z(80) + .012);
    for (let i = 0; i <= 14; i++) box(g, .075, .64, .075, trimMat, -12.9 + i * 1.843, .41, Z(80) + .035);
    box(g, 26.4, .09, .12, lam(0x8b6d4b), 0, .72, Z(80) + .045); box(g, 26.4, .16, .14, trimMat, 0, 2.99, Z(80) + .03);
    for (const s of [-1, 1]) {
      const px = s * 12.98; box(g, .055, .6, 16.5, panelMat, px, .38, 0);
      for (let i = 0; i <= 9; i++) box(g, .075, .64, .075, trimMat, px, .41, -7.3 + i * 1.62);
      box(g, .11, .09, 16.5, lam(0x8b6d4b), px, .72, 0); box(g, .13, .16, 16.5, trimMat, px, 2.99, 0);
    }
    for (const s of [-1, 1]) {
      const cx = s * 7.9; box(g, 10.2, .6, .055, panelMat, cx, .38, Z(732));
      for (let i = 0; i <= 5; i++) box(g, .075, .64, .075, trimMat, cx - 4.7 + i * 1.88, .41, Z(732) + .03);
      box(g, 10.2, .09, .11, lam(0x8b6d4b), cx, .72, Z(732) + .03); box(g, 10.2, .16, .13, trimMat, cx, 2.99, Z(732) + .02);
    }
    const blindTypes = ['garage', 'lab', 'warehouse', 'studio', 'station'];
    const curtainCols = { home: 0x9f7d61, villa: 0x5c3b43, clinic: 0x88b4bb, archive: 0x7a5c42, cafe: 0x955d4c, office: 0x5d7788, theater: 0x64222b, school: 0x617483, apartment: 0x81705e };
    for (const wx of [-8.4, 0, 8.4]) curtains(wx, blindTypes.includes(type) ? 'blinds' : 'curtains', curtainCols[type] || (type === 'shop' ? 0x8e6a4e : 0xb6a78a));
    // 北墙四个空档的成组挂画 + 东西墙画廊 + 挂钟
    const northArt = [[-11.25, 1.48, 1.3, .84], [-5.1, 1.43, 1.72, .98], [5.1, 1.43, 1.72, .98], [11.25, 1.48, 1.3, .84]];
    northArt.forEach((a, i) => hangArt('north', a[0], a[1], a[2], a[3], i + Math.floor(rnd() * 5), i % 2 ? 0x3e332c : 0x513a29));
    for (const a of [['east', -4.5, 1.58, 1.7, 1.0], ['east', 3.0, 1.56, 1.25, .84], ['west', -3.7, 1.6, 1.35, .88], ['west', 3.9, 1.55, 1.7, 1.0]]) hangArt(a[0], a[1], a[2], a[3], a[4], Math.floor(rnd() * 10), 0x4a3628);
    if (!['theater', 'garage', 'warehouse', 'lab', 'studio'].includes(type)) wallClock('east', -1.3, 2.14, .26);
    // 入口门垫：拼色、双层边线与流苏
    floorPlane(g, 4.6, 1.65, lam(0x322a26), 0, .0125, Z(660)); floorPlane(g, 4.05, 1.15, lam(pal.accent, { transparent: true, opacity: .46 }), 0, .015, Z(660));
    const fringeMat = lam(0xb59a6e, { transparent: true, opacity: .8 }); for (let k = 0; k < 24; k++) { const fx = -2.25 + k * .195; box(g, .034, .014, .17, fringeMat, fx, .019, Z(623)); box(g, .034, .014, .17, fringeMat, fx, .019, Z(697)); }
    // 住宅类门厅衣帽架、鞋柜
    if (['home', 'apartment', 'villa', 'office'].includes(type)) {
      const rx = X(160), rz = Z(650);
      cyl(g, .035, .045, 1.86, lam(0x463326), rx, .93, rz, 10); cyl(g, .25, .3, .06, lam(0x2e241e), rx, .03, rz, 14); cyl(g, .05, .06, .1, lam(0x9c8053), rx, 1.82, rz, 10);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .35; const hook = box(g, .22, .045, .045, lam(0x9b7c4e), rx + Math.cos(a) * .12, 1.82, rz + Math.sin(a) * .12, -a); hook.rotation.z = Math.cos(a) * .22; }
      box(g, .5, .82, .17, lam(0x3b3039), rx + .28, 1.25, rz, 0, 0, .035); box(g, .28, .68, .13, lam(0x51414b), rx + .3, 1.26, rz + .01, 0, 0, -.06);
      box(g, .2, .26, .18, lam(0x7a5d43), rx - .18, 1.35, rz + .06); // 挂包
      cyl(g, .15, .17, .085, lam(0x2c2727), rx - .04, 1.68, rz + .28, 14); cyl(g, .25, .26, .025, lam(0x2c2727), rx - .04, 1.61, rz + .28, 16);
      const sxg = new T.Group(); sxg.position.set(X(1010), 0, Z(665)); g.add(sxg);
      box(sxg, 1.5, .06, .44, lam(0x4d3728), 0, .58, 0); box(sxg, 1.5, .05, .44, lam(0x4d3728), 0, .25, 0); box(sxg, 1.44, .045, .4, lam(0x6d5038), 0, .84, 0);
      for (const s of [-.68, .68]) box(sxg, .07, .82, .42, lam(0x3a2a20), s, .41, 0);
      for (let k = 0; k < 3; k++) { box(sxg, .26, .11, .32, lam([0x2c2926, 0x4a332c, 0x26333d][k]), -.46 + k * .46, .67, .02); box(sxg, .25, .13, .33, lam([0x302c28, 0x523b32, 0x2c3a44][k]), -.45 + k * .46, .33, .02); }
    }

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
      if (C[0]) { box(g, W(640), .55, W(150), lam(0x3b2422), X(500), .28, Z(185)); box(g, W(640), .07, W(150), lam(0x5b3c2f), X(500), .59, Z(185)); paintFloorMat(500, 185, 620, 140, 0x462521, .85); }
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
    // ---------- 精装修 II：各房型专属陈设、灯具、气氛与可动细节 ----------
    if (type === 'home') {
      ceilingFan(0, 2.7, 0xffd39a); pendant(-4.2, 1.3, 0xffcc8b, { style: 'globe', drop: .3, r: .18, opacity: .36 });
      // 床头柜、台灯、闹钟、书堆
      const nx = X(116), nz = Z(300); box(g, .52, .56, .46, lam(0x4a3529), nx, .3, nz); box(g, .58, .055, .52, lam(0x775739), nx, .6, nz); box(g, .42, .18, .05, lam(0x5e4533), nx, .42, nz + .24); box(g, .16, .045, .05, lam(0xc5a46b), nx, .42, nz + .27);
      cyl(g, .075, .095, .05, lam(0x372a22), nx, .66, nz - .04, 12); cyl(g, .015, .02, .2, lam(0xa78b57), nx, .77, nz - .04, 8); const ns = cyl(g, .12, .19, .2, lam(0xead2a7, { transparent: true, opacity: .9 }), nx, .92, nz - .04, 14); const nsg = glowSprite(0xffc985, 1.25, .45); nsg.position.set(nx, .92, nz - .04); g.add(nsg); dyn.glows.push({ sp: nsg, base: .45, ph: 1.1 });
      box(g, .15, .09, .07, lam(0x2c2b2d), nx - .05, .67, nz + .14); box(g, .085, .05, .02, bas(0xc54b42), nx - .05, .67, nz + .18); bookStack(nx + .12, nz + .12, .62, 2);
      // 老式电视：发光扫描屏 + 游戏机 + 音箱
      if (C[1]) {
        const tvG = new T.Group(); tvG.position.set(C[1].cx + .18, 1.13, C[1].cz + .03); g.add(tvG);
        const scr = new T.Mesh(new T.PlaneGeometry(1.95, 1.03), bas(0x5ca8bd, { transparent: true, opacity: .62 })); tvG.add(scr); const scan = new T.Group(); tvG.add(scan); for (let k = 0; k < 7; k++) box(scan, 1.86, .018, .01, bas(0xd5f3ee, { transparent: true, opacity: .36 }), 0, .43 - k * .14, .012);
        const tvGlow = glowSprite(0x72c5da, 2.4, .26); tvGlow.position.set(C[1].cx + .18, 1.13, C[1].cz + .14); g.add(tvGlow); dyn.glows.push({ sp: tvGlow, base: .26, ph: .7 }); dyn.effects.push({ type: 'tv', obj: scan, glow: tvGlow, ph: rnd() * 10 });
        box(g, .45, .1, .3, lam(0x24262a), C[1].cx - 2.7, .87, C[1].cz + .42); box(g, .34, .055, .2, lam(0x434b52), C[1].cx - 2.7, .94, C[1].cz + .42); for (const s of [-.2, .2]) { box(g, .07, .2, .2, lam(0x191d20), C[1].cx - 2.7 + s, .98, C[1].cz + .42); const gs = glowSprite(0x72c5da, .4, .3); gs.position.set(C[1].cx - 2.7 + s, .99, C[1].cz + .44); g.add(gs); }
        for (const s of [-1, 1]) { box(g, .26, .38, .25, lam(0x24201e), C[1].cx + .18 + s * 2.65, .95, C[1].cz + .3); cyl(g, .075, .075, .025, lam(0x56514e), C[1].cx + .18 + s * 2.65, 1.02, C[1].cz + .43, 12).rotation.x = Math.PI / 2; cyl(g, .04, .04, .025, lam(0x161616), C[1].cx + .18 + s * 2.65, .9, C[1].cz + .43, 12).rotation.x = Math.PI / 2; }
        // 电视屏幕前的热茶杯
        mug(C[1].cx - .5, C[1].cz + .58, .84, 0xd5c5a9);
      }
      // 游戏头盔信号环与线缆
      const hr = new T.Mesh(new T.TorusGeometry(.42, .025, 7, 28), bas(0x72d9e0)); hr.rotation.x = Math.PI / 2; hr.position.set(X(600), .95, Z(250)); g.add(hr); dyn.effects.push({ type: 'ring', obj: hr, ph: 0 });
      for (const s of [-1, 1]) { box(g, .025, .025, 1.8, lam(0x22262a), X(600) + s * .2, .035, Z(320), s * .08); const cable = cyl(g, .022, .022, .82, lam(0x212529), X(600) + s * .25, .52, Z(250) + s * .02, 6); cable.rotation.x = -.25; }
      // 装备柜、挂衣、眼镜、游戏手柄
      box(g, .58, 1.76, .46, lam(0x344039), X(1070), .9, Z(460)); box(g, .62, .075, .5, lam(0x1d2622), X(1070), 1.81, Z(460)); for (const s of [-.16, .16]) { box(g, .24, 1.55, .045, lam(0x2a342e), X(1070) + s, .9, Z(460) + .24); box(g, .035, .16, .045, lam(0xb49a62), X(1070) + s * .25, .9, Z(460) + .27); } for (let k = 0; k < 5; k++) box(g, .26, .025, .045, lam(0x161d19), X(1070), 1.47 - k * .07, Z(460) + .245);
      floorLamp(X(1052), Z(605), 0xffc985); plant(X(105), Z(600));
      // 冰箱/矮柜与玻璃瓶
      box(g, .95, .86, .36, lam(0x4e4038), X(810), .43, Z(682)); box(g, .99, .06, .41, lam(0x8d6f50), X(810), .89, Z(682)); for (let k = 0; k < 3; k++) { box(g, .24, .31, .045, lam(0x5d4a40), X(810) - .3 + k * .3, .42, Z(682) + .2); sph(g, .035, lam(0xc5aa6c), X(810) - .3 + k * .3, .42, Z(682) + .24); }
    } else if (type === 'apartment') {
      ceilingFan(0, 2.2, 0xffd7a0); pendant(-4.5, 2.6, 0xffcf97, { style: 'globe', drop: .34 }); pendant(4.5, 2.6, 0xffcf97, { style: 'globe', drop: .34 });
      // 电梯门与楼层指示（东墙）、信箱与公告栏（西墙/北墙）
      const ex = X(1116), ez = Z(395); box(g, .11, 2.28, 1.55, lam(0x33383b), ex, 1.16, ez); box(g, .07, 2.08, .69, lam(0x7c878b), ex - .07, 1.13, ez - .38); box(g, .07, 2.08, .69, lam(0x727d81), ex - .07, 1.13, ez + .38); box(g, .03, 1.25, .08, lam(0xb5a16f), ex - .11, 1.14, ez);
      box(g, .12, .26, .62, lam(0x101517), ex - .06, 2.46, ez); const flr = signMesh({ text: '3F ▲', size: 46, w: 190, h: 80, bg: '#0d1215', border: 'rgba(222,170,90,.4)', color: '#e7b76f', mw: .52, mh: .218 }); flr.position.set(ex - .135, 2.46, ez); flr.rotation.y = -Math.PI / 2; g.add(flr);
      box(g, .07, .3, .15, lam(0x9fa6a2), ex - .07, 1.2, ez + 1.05); const btn = sph(g, .03, bas(0xe6b15c), ex - .115, 1.26, ez + 1.05); const bsp = glowSprite(0xe6b15c, .55, .4); bsp.position.set(ex - .14, 1.26, ez + 1.05); g.add(bsp);
      // 沙发靠垫与毛毯
      if (C[0]) { for (let k = 0; k < 3; k++) { const bx = C[0].cx - .82 + k * .82; box(g, .56, .33, .17, lam([0x9d6f57, 0x6f868e, 0xa58e6c][k]), bx, .85, C[0].cz - .34, 0, -.16, k === 1 ? .08 : -.08); } box(g, C[0].w * .32, .05, .38, lam(0xbc9c7c), C[0].cx + C[0].w * .22, .66, C[0].cz + .12); }
      // 茶几、茶具、盆栽与杂志
      const tx = X(600), tz = Z(445); box(g, 1.3, .07, .62, lam(0x5b4333), tx, .46, tz); for (const s of [-.5, .5]) for (const zz of [-.2, .2]) box(g, .07, .44, .07, lam(0x33261e), tx + s, .22, tz + zz); box(g, 1.05, .035, .45, lam(0x83664c), tx, .51, tz); mug(tx - .25, tz + .04, .53, 0xd6ccba); mug(tx + .06, tz - .1, .53, 0x9a5e52); box(g, .36, .025, .26, lam(0x49606d), tx + .32, .54, tz + .06, .24); box(g, .34, .02, .24, lam(0xc7b891), tx + .36, .565, tz + .04, -.15);
      // 信箱墙与软木公告栏
      const mb = new T.Group(); mb.position.set(X(168), 1.46, Z(430)); mb.rotation.y = Math.PI / 2; g.add(mb); box(mb, 1.6, .64, .13, lam(0x50585a), 0, 0, 0); for (let k = 0; k < 8; k++) { const mx = -.6 + (k % 4) * .4, my = k < 4 ? .15 : -.15; box(mb, .32, .25, .04, lam(k % 2 ? 0x9aa3a0 : 0x7e8b8c), mx, my, .085); box(mb, .14, .035, .035, lam(0xd0ae71), mx, my, .12); }
      const bb = new T.Group(); bb.position.set(X(168), 1.62, Z(230)); bb.rotation.y = Math.PI / 2; g.add(bb); box(bb, 1.45, 1.0, .075, lam(0x6d5138), 0, 0, 0); box(bb, 1.3, .86, .035, lam(0xb89e75), 0, 0, .05); for (let k = 0; k < 7; k++) box(bb, .22 + (k % 2) * .08, .26 + (k % 3) * .04, .02, lam([0xe3d5b5, 0xd2c19c, 0xedc9a0][k % 3]), -.48 + (k % 3) * .38 + (k % 2) * .06, .24 - Math.floor(k / 3) * .35, .075, k * .08 - .1); for (let k = 0; k < 5; k++) sph(bb, .018, lam(k % 2 ? 0xb44b44 : 0x4d7b95), -.48 + (k % 3) * .38, .35 - Math.floor(k / 3) * .32, .095);
      // 绿植、边几、报纸
      plant(X(1070), Z(610)); box(g, .16, .36, .12, lam(0x3f3732), X(1070), .18, Z(610)); bookStack(X(1080), Z(555), .02, 4); floorLamp(X(118), Z(600), 0xffcb88);
    } else if (type === 'villa') {
      // 壁炉、炉火与壁炉钟；高背扶手椅；落地灯
      ceilingFan(0, 2.0, 0xffd0a0); chandelier(0, 1.2, 0xffca86, .55);
      const fx = C[1] ? C[1].cx : X(860), fz = C[1] ? C[1].cz : Z(200);
      box(g, 2.9, .32, .82, lam(0x6a5a50), fx, .16, fz + .12); box(g, 2.55, 1.7, .45, lam(0x4b3d35), fx, 1.05, fz - .1); box(g, 1.5, 1.15, .45, bas(0x140d0a), fx, .75, fz + .09); // 石框与炉膛
      for (let k = 0; k < 4; k++) { const log = cyl(g, .07, .08, 1.15, lam(k % 2 ? 0x4d3222 : 0x5d3b27), fx - .1 + (k - 1.5) * .13, .35 + (k % 2) * .09, fz + .23, 8); log.rotation.z = Math.PI / 2 + (k - 1.5) * .16; }
      const fire = new T.Group(); fire.position.set(fx, .58, fz + .3); g.add(fire); for (let k = 0; k < 5; k++) { const fl = sph(fire, .11 + (k % 3) * .03, bas(k % 2 ? 0xffa14a : 0xffd071, { transparent: true, opacity: .8 }), -.28 + k * .14, .1 + (k % 2) * .1, 0, .75, 1.7 + (k % 3) * .4, .6); dyn.effects.push({ type: 'flame', obj: fl, ph: k * 1.7 }); }
      const fsp = glowSprite(0xff8f4f, 4.6, .42); fsp.position.set(fx, .82, fz + .5); g.add(fsp); dyn.glows.push({ sp: fsp, base: .42, ph: 1.7 }); const flamp = new T.PointLight(0xff8d50, .9, 9, 2); flamp.position.set(fx, .95, fz + .7); g.add(flamp); flamp.userData.baseI = .9; dyn.lights.push(flamp); dyn.effects.push({ type: 'fireLight', light: flamp, base: .9, sp: fsp, baseSp: .42, ph: .3 });
      box(g, 3.05, .16, 1.05, lam(0x8a7050), fx, 1.95, fz + .08); box(g, 2.85, .08, .95, lam(0xa98b60), fx, 2.07, fz + .08); // 壁炉台
      for (const s of [-.95, .95]) { cyl(g, .065, .09, .09, lam(0xb7975c), fx + s, 2.15, fz + .14, 12); cyl(g, .025, .035, .34, lam(0xe8d6ad), fx + s, 2.36, fz + .14, 8); sph(g, .05, bas(0xffd78e), fx + s, 2.56, fz + .14, .7, 1.5, .7); const gl = glowSprite(0xffc27a, .8, .4); gl.position.set(fx + s, 2.56, fz + .16); g.add(gl); dyn.glows.push({ sp: gl, base: .4, ph: s }); }
      box(g, .5, .36, .22, lam(0x3b2c23), fx, 2.26, fz + .05); const fc = cyl(g, .14, .14, .04, lam(0xe6d6ad), fx, 2.3, fz + .18, 18); fc.rotation.x = Math.PI / 2; box(g, .12, .07, .02, lam(0x35271f), fx - .04, 2.3, fz + .21); box(g, .045, .1, .02, lam(0x35271f), fx + .02, 2.29, fz + .22);
      hangArt('north', fx, 2.7, 1.05, .74, 3, 0x7f5d36, true);
      // 高背扶手椅与边几
      const ax = X(640), az = Z(420); const ac = new T.Group(); ac.position.set(ax, 0, az); ac.rotation.y = -.42; g.add(ac); box(ac, .86, .5, .82, lam(0x593e35), 0, .35, 0); box(ac, .86, 1.2, .18, lam(0x51372f), 0, .94, -.35); box(ac, .72, .14, .65, lam(0x785346), 0, .65, .05); for (const s of [-1, 1]) { box(ac, .14, .56, .78, lam(0x563b31), s * .43, .74, 0); box(ac, .16, .1, .68, lam(0x6d4d40), s * .43, .57, .02); } for (const s of [-.34, .34]) for (const zz of [-.32, .32]) cyl(ac, .045, .035, .12, lam(0x2e231d), s, .06, zz, 8);
      box(ac, .36, .36, .18, lam(0x9f6f59), -.11, .87, -.21, 0, 0, .12);
      const stx = X(545), stz = Z(418); cyl(g, .32, .36, .06, lam(0x4b372b), stx, .65, stz, 18); cyl(g, .06, .08, .62, lam(0x31241c), stx, .32, stz, 10); cyl(g, .22, .27, .045, lam(0x34251e), stx, .025, stz, 16);
      cyl(g, .07, .095, .18, lam(0x6d4b37), stx - .08, .82, stz + .02, 12); cyl(g, .02, .026, .24, lam(0xc09f69), stx - .08, 1.04, stz + .02, 8); const sh = cyl(g, .17, .25, .25, lam(0xe6cda1, { transparent: true, opacity: .9 }), stx - .08, 1.2, stz + .02, 16); const sg = glowSprite(0xffcb84, 1.7, .42); sg.position.set(stx - .08, 1.19, stz + .02); g.add(sg); dyn.glows.push({ sp: sg, base: .42, ph: .5 });
      mug(stx + .13, stz + .05, .71, 0xd7cab5); bookStack(stx + .05, stz - .1, .7, 2); bottle(stx + .18, stz - .13, .69, 0x77502f);
      // 藏书柜、留声机、地球仪、盆栽、落地灯
      shelf(1030, 360, 1110, 620, 2.2, 0x3c2b20, 'books'); box(g, .62, .39, .42, lam(0x2c2420), X(1080), 1.38, Z(400)); box(g, .62, .12, .42, lam(0x4a382c), X(1080), 1.62, Z(400)); const horn = sph(g, .3, lam(0xb88d51), X(1080), 1.96, Z(400), 1.2, .95, .55); cyl(g, .055, .22, .42, lam(0xb08851), X(1080), 1.96, Z(400) + .12, 14).rotation.x = -1.0;
      const globe = sph(g, .22, lam(0x486e80), X(400), 1.05, Z(385), 1, 1, 1); for (let k = 0; k < 5; k++) sph(g, .075, lam(0x7a8d62), X(400) + Math.cos(k * 1.4) * .12, 1.05 + Math.sin(k * 2.1) * .1, Z(385) + Math.sin(k * 1.4) * .15, 1.25, .75, .25); const gr = new T.Mesh(new T.TorusGeometry(.25, .018, 6, 24), lam(0xb99a5d)); gr.position.set(X(400), 1.05, Z(385)); gr.rotation.y = .45; g.add(gr); cyl(g, .035, .04, .72, lam(0x463326), X(400), .36, Z(385), 8); cyl(g, .22, .25, .07, lam(0x382a21), X(400), .035, Z(385), 14);
      plant(X(265), Z(600)); floorLamp(X(1000), Z(610), 0xffcb88);
    } else if (type === 'clinic') {
      // 输液架、心电监护、隔帘轨、轮椅、饮水机
      for (const bx of [290, 570]) {
        const px = X(bx), pz = Z(315); cyl(g, .025, .03, 1.82, lam(0x9ca9ab), px + .95, .93, pz, 8); const base = cyl(g, .22, .25, .055, lam(0x5f6d70), px + .95, .03, pz, 12); for (const s of [-1, 1]) { cyl(g, .012, .012, .28, lam(0x9ca9ab), px + .95 + s * .12, 1.82, pz, 6); }
        const bag = sph(g, .1, bas(0xd5e7dc, { transparent: true, opacity: .72 }), px + .92, 1.61, pz + .02, .85, 1.55, .85);
        box(g, .22, .11, .035, lam(0xc9d8d5), px + .95, 1.56, pz + .26); box(g, .012, .012, .42, lam(0xb1c5c3), px + .92, 1.36, pz + .12, -.3, 0, 0);
        const mon = new T.Group(); mon.position.set(X(bx + 80), 1.04, Z(300) + .5); g.add(mon); box(mon, .34, .25, .14, lam(0x1c2427), 0, 0, 0); box(mon, .27, .16, .035, bas(0x182a25), 0, .01, .085); const wv = bas(0x7de0a7); for (let k = 0; k < 4; k++) { const seg = box(mon, .05, .012, .02, wv, -.09 + k * .055, .012 + (k % 2) * .04, .11, 0, 0, k % 2 ? .7 : -.5); } const mg = glowSprite(0x7de0a7, .65, .32); mg.position.set(X(bx + 80), 1.05, Z(300) + .62); g.add(mg); dyn.glows.push({ sp: mg, base: .32, ph: bx }); cyl(mon, .02, .025, .55, lam(0x7b8788), 0, -.4, 0, 8); box(mon, .26, .05, .24, lam(0x626e70), 0, -.64, 0);
      }
      // 顶部隔帘轨与束起的米白隔帘
      for (const bx of [290, 570]) { box(g, 3.6, .045, .045, lam(0x9baaa9), X(bx), 2.62, Z(200)); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) { const drape = cyl(g, .035, .105, 1.72, lam(0xd5dfd8, { transparent: true, opacity: .87 }), X(bx) + s * 1.7, 1.73, Z(200) + k * .035, 7); drape.scale.z = .6; } } }
      // 轮椅
      const wc = new T.Group(); wc.position.set(X(990), 0, Z(600)); g.add(wc); for (const s of [-1, 1]) { const wheel = new T.Mesh(new T.TorusGeometry(.27, .035, 7, 18), lam(0x2d3336)); wheel.position.set(s * .34, .32, 0); wheel.rotation.y = Math.PI / 2; wc.add(wheel); for (let k = 0; k < 4; k++) { const sp = box(wc, .018, .5, .018, lam(0x8b9899), s * .34, .32, 0, 0, k * Math.PI / 4, 0); } const cw = cyl(wc, .1, .1, .045, lam(0x1e2325), s * .4, .11, .28, 12); cw.rotation.x = Math.PI / 2; }
      box(wc, .56, .07, .5, lam(0x3f6068), 0, .59, 0); box(wc, .56, .52, .065, lam(0x324b52), 0, .86, -.26); box(wc, .56, .18, .07, lam(0x73a3a8), 0, .7, .26); for (const s of [-1, 1]) { const ha = box(wc, .045, .045, .46, lam(0x9ca9ab), s * .3, .69, .2); box(wc, .035, .04, .07, lam(0x22282a), s * .3, .42, .32, 0, 0, 0); box(wc, .04, .1, .04, lam(0x3d4e52), s * .31, .48, -.28); }
      // 饮水机、垃圾分类、挂画补充
      const dw = X(110); box(g, .36, 1.04, .34, lam(0xdde2df), dw, .52, Z(430)); box(g, .28, .36, .12, lam(0x465256), dw, .85, Z(430) + .2); cyl(g, .045, .045, .035, lam(0x3e8daf), dw - .07, .92, Z(430) + .27, 8).rotation.x = Math.PI / 2; cyl(g, .045, .045, .035, lam(0xb34d48), dw + .07, .92, Z(430) + .27, 8).rotation.x = Math.PI / 2; cyl(g, .19, .22, .52, lam(0x9ed1dc, { transparent: true, opacity: .5 }), dw, 1.38, Z(430), 14);
      box(g, .42, .58, .38, lam(0x4a6464), X(970), .3, Z(680)); box(g, .42, .58, .38, lam(0x506c52), X(1030), .3, Z(680)); for (const xx of [970, 1030]) box(g, .3, .065, .26, lam(0x232d2d), X(xx), .62, Z(680));
      plant(X(1070), Z(560));
    } else if (type === 'cafe') {
      // 吊灯、吧台意式咖啡机、甜点柜、菜单黑板、杂志架、绿植
      for (const [px, pz] of [[C[1]?.px || X(770), Z(350)], [C[2]?.px || X(845), Z(470)], [X(330), Z(340)], [X(990), Z(360)]]) pendant((px - 600) * IS, pz, 0xffb66e, { style: 'industrial', drop: .48, shade: 0x493528, opacity: .42, light: px < 400 ? .22 : .0 });
      // 咖啡机（不锈钢机身、压力表、蒸汽管、杯碟）
      const bx = X(320), bz = Z(185); box(g, .95, .56, .54, lam(0xb8c1c0), bx - .6, 1.48, bz + .03); box(g, .86, .1, .5, lam(0x8a9698), bx - .6, 1.8, bz + .03); box(g, .95, .16, .46, lam(0x707b7d), bx - .6, 1.26, bz + .12); for (const s of [-.26, .26]) { cyl(g, .065, .065, .12, lam(0x333b3d), bx - .6 + s, 1.34, bz + .38, 12).rotation.x = Math.PI / 2; cyl(g, .029, .016, .19, lam(0x4c5658), bx - .6 + s, 1.16, bz + .4, 8); } const gauge = cyl(g, .085, .085, .035, lam(0xe5ddca), bx - .6, 1.66, bz + .33, 18); gauge.rotation.x = Math.PI / 2; box(g, .03, .07, .03, lam(0x9e3e34), bx - .6, 1.67, bz + .36); for (let k = 0; k < 3; k++) { cyl(g, .05, .04, .075, lam(0xeee8dc), bx - .95 + k * .12, 1.13, bz + .38, 12); cyl(g, .065, .06, .015, lam(0xded5c3), bx - .95 + k * .12, 1.085, bz + .38, 12); } const steam = glowSprite(0xdfe9e7, 1.2, .16); steam.position.set(bx - .6, 1.92, bz + .2); g.add(steam); dyn.effects.push({ type: 'steam', sp: steam, base: .16, ph: 1.1 });
      // 甜点玻璃柜
      const gc = new T.Group(); gc.position.set(X(450), 1.18, Z(230)); g.add(gc); box(gc, 1.0, .055, .5, lam(0x5f4a38), 0, -.36, 0); box(gc, 1.0, .47, .035, bas(0xcfe8e5, { transparent: true, opacity: .22 }), 0, -.1, .25); for (const s of [-.48, .48]) { box(gc, .035, .5, .5, lam(0x9cb8b8, { transparent: true, opacity: .35 }), s, -.1, 0); for (let k = 0; k < 3; k++) { const cake = cyl(gc, .11, .13, .16, lam([0xe3b67e, 0xbc7559, 0xe6d3a9][k]), s * -.4 + k * .07, -.22, -.06 + k * .05, 14); sph(gc, .035, lam(k === 1 ? 0x8e3f3d : 0xf1e4c8), s * -.4 + k * .07, -.12, -.06 + k * .05, 1.1, .8, 1.1); } } box(gc, 1.01, .04, .51, lam(0x9a7a51), 0, .13, 0);
      // 黑板菜单（东墙）与层板
      const menu = new T.Group(); menu.position.set(X(1118), 1.72, Z(430)); menu.rotation.y = -Math.PI / 2; g.add(menu); box(menu, 1.5, 1.25, .07, lam(0x5a402a), 0, 0, 0); box(menu, 1.32, 1.07, .04, lam(0x27342e), 0, 0, .05); for (let k = 0; k < 6; k++) box(menu, .65 - (k % 3) * .12, .035, .025, lam(0xdcd6c0), -.33 + (k % 2) * .08, .38 - k * .14, .085); for (let k = 0; k < 4; k++) box(menu, .16, .03, .025, lam(0xdba966), .46, .34 - k * .16, .085); const smSign = signMesh({ text: '今日烘焙 · 手冲咖啡', size: 42, w: 520, h: 82, bg: '#27342e', border: 'rgba(210,170,110,.5)', color: '#ead8b6', mw: 1.25, mh: .2 }); smSign.position.set(X(1118) - .085, 2.46, Z(430)); smSign.rotation.y = -Math.PI / 2; g.add(smSign);
      // 杂志架、落地灯、盆栽
      box(g, .52, .88, .36, lam(0x4b3728), X(1080), .44, Z(610)); for (let k = 0; k < 4; k++) { box(g, .4, .045, .33, lam(0x6e5037), X(1080), .68 - k * .17, Z(610)); box(g, .36, .2, .035, lam([0xbc8a5e, 0x77909a, 0xb65d54, 0xd4ba85][k]), X(1080), .79 - k * .17, Z(610) - .015, k * .05 - .08); }
      plant(X(1040), Z(565)); plant(X(160), Z(560)); floorLamp(X(1000), Z(200), 0xffc27d);
    } else if (type === 'garage') {
      // 举升机管线、轮胎堆、油桶、工具挂板、焊接火花、警示斑马线
      for (const xx of [540, 840]) { box(g, .1, 2.15, .14, lam(0x2c3436), X(xx) - .16, 1.1, Z(330), 0, 0, -.06); cyl(g, .055, .055, .52, lam(0xb98b4b), X(xx), 2.28, Z(330), 12); }
      const pegboard = new T.Group(); pegboard.position.set(X(900), 1.7, Z(270)); g.add(pegboard); box(pegboard, 1.5, .92, .065, lam(0x9d8662), 0, 0, 0); for (let k = 0; k < 10; k++) sph(pegboard, .015, lam(0x40342a), -.64 + (k % 5) * .32, .33 - Math.floor(k / 5) * .35, .042, 1, 1, 1);
      for (let k = 0; k < 6; k++) { const tool = box(pegboard, .055, .28 + (k % 3) * .1, .045, lam(0xa7b1b3), -.55 + k * .22, .18 - (k % 2) * .19, .065, 0, 0, (k - 2) * .09); box(pegboard, .11, .085, .05, lam(k % 3 ? 0x8f4a3c : 0xccaa55), -.55 + k * .22, .32 - (k % 2) * .19, .065); }
      // 工具车、油桶、轮胎、零件箱
      const tb = X(1060), tbz = Z(510); box(g, 1.24, .82, .58, lam(0x9b3f36), tb, .44, tbz); box(g, 1.3, .09, .63, lam(0x282d2f), tb, .89, tbz); for (let k = 0; k < 3; k++) { box(g, 1.14, .2, .055, lam(0x7e312a), tb, .68 - k * .23, tbz + .305); box(g, .62, .045, .065, lam(0xc9d1cf), tb, .72 - k * .23, tbz + .35); } for (const s of [-.5, .5]) { const cw = cyl(g, .095, .095, .06, lam(0x181d1f), tb + s, .1, tbz + .2, 12); cw.rotation.x = Math.PI / 2; } box(g, .8, .085, .45, lam(0x23292c), tb, .97, tbz - .1);
      for (const [ox, oz, col] of [[X(170), Z(510), 0x3f6b7b], [X(220), Z(510), 0x95423a]]) { cyl(g, .32, .32, .9, lam(col), ox, .45, oz, 18); for (const y of [.15, .75]) { const ring = new T.Mesh(new T.TorusGeometry(.33, .035, 7, 22), lam(0x262b2e)); ring.rotation.x = Math.PI / 2; ring.position.set(ox, y, oz); g.add(ring); } cyl(g, .07, .07, .06, lam(0x8f999a), ox, .93, oz, 10); }
      for (let k = 0; k < 4; k++) { const tire = new T.Mesh(new T.TorusGeometry(.34, .14, 9, 18), lam(0x16191b)); tire.position.set(X(140), .16 + k * .2, Z(620)); tire.rotation.x = Math.PI / 2; tire.rotation.z = k * .16; g.add(tire); }
      box(g, 1.3, .34, .45, lam(0x625448), X(740), .18, Z(625)); for (let k = 0; k < 4; k++) box(g, .26, .22, .3, lam([0x5b4a3c, 0x896f4c, 0x424d50, 0x6f5142][k]), X(740) - .46 + k * .3, .48, Z(625));
      // 地面警示斑马线与举升点光标
      for (let k = 0; k < 7; k++) paintStripe(X(470), Z(595) + k * .2, 2.5); // 注意：paintStripe 定义在下方 if 之外
      const weldl = glowSprite(0x9fdcff, 1.5, .3); weldl.position.set(X(450), 1.25, Z(360)); g.add(weldl); dyn.effects.push({ type: 'weld', sp: weldl, base: .3, ph: 2.2 });
    } else if (type === 'archive') {
      // 滑轨梯、卡片柜、绿罩台灯、地球仪、书车和卷轴筒
      const lx = X(845); for (const s of [-.32, .32]) { const rail = box(g, .07, 2.62, .07, lam(0x7f603e), lx + s, 1.32, Z(264), 0, .12, 0); } for (let k = 0; k < 7; k++) box(g, .66, .065, .07, lam(0x93734a), lx, .24 + k * .35, Z(279) + k * .035); for (const s of [-.32, .32]) { const wh = cyl(g, .07, .07, .08, lam(0x2f2621), lx + s, 2.57, Z(266), 12); wh.rotation.z = Math.PI / 2; }
      // 卡片目录柜
      const cx = X(1050), cz = Z(490); box(g, 1.15, 1.45, .55, lam(0x4f3a2a), cx, .73, cz); for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { box(g, .29, .21, .045, lam(0x71553c), cx - .34 + k * .34, 1.21 - r * .3, cz + .295); box(g, .1, .045, .06, lam(0xb79a66), cx - .34 + k * .34, 1.21 - r * .3, cz + .335); box(g, .15, .06, .03, lam(0xd5c7a4), cx - .34 + k * .34, 1.27 - r * .3, cz + .322); }
      // 阅读桌绿罩台灯、书堆、放大镜、墨水瓶、卷轴
      if (C[1]) { const dx = C[1].cx - 1.3, dz = C[1].cz; cyl(g, .12, .15, .045, lam(0x9c7d48), dx, .91, dz, 14); cyl(g, .025, .03, .28, lam(0x9c7d48), dx, 1.07, dz, 8); const shade = cyl(g, .07, .26, .13, lam(0x2f6d58, { transparent: true, opacity: .92 }), dx, 1.25, dz + .06, 16); const gl = glowSprite(0xdfe8ae, 1.5, .4); gl.position.set(dx, 1.16, dz + .1); g.add(gl); dyn.glows.push({ sp: gl, base: .4, ph: 2.1 }); bookStack(C[1].cx + 1.5, C[1].cz + .12, .88, 4); cyl(g, .06, .06, .025, lam(0xc9a86b), C[1].cx - 2, .9, C[1].cz + .05, 14); cyl(g, .045, .045, .018, bas(0xa9d6df, { transparent: true, opacity: .55 }), C[1].cx - 2, .92, C[1].cz + .05, 14); box(g, .16, .24, .16, lam(0x2d3a44), C[1].cx + .3, .99, C[1].cz - .25); }
      // 书车与地板书堆
      const bcx = X(1040), bcz = Z(610); for (const s of [-.48, .48]) { box(g, .065, 1.05, .1, lam(0x5e4a36), bcx + s, .6, bcz); for (const zz of [-.28, .28]) { const wh = cyl(g, .08, .08, .055, lam(0x202529), bcx + s, .11, bcz + zz, 12); wh.rotation.z = Math.PI / 2; } } for (let k = 0; k < 3; k++) { box(g, 1.02, .055, .52, lam(0x83633f), bcx, .27 + k * .31, bcz); for (let j = 0; j < 6; j++) box(g, .11, .2 + (j % 3) * .04, .36, lam([0x8c4d3d, 0x4e6370, 0x9c8351, 0x57694f, 0xb7a686][j % 5]), bcx - .38 + j * .14, .4 + k * .31, bcz + .02); }
      for (let k = 0; k < 3; k++) bookStack(X(400) + k * .15, Z(610), .02, 4 + k, null);
      const tube = new T.Mesh(new T.CylinderGeometry(.038, .038, 1.2, 10), lam(0xd9c7a0)); tube.position.set(X(440), .08, Z(640)); tube.rotation.z = Math.PI / 2; g.add(tube); for (let k = 0; k < 3; k++) { const r = new T.Mesh(new T.TorusGeometry(.043, .022, 6, 12), lam(0x93493f)); r.position.set(X(440) - .3 + k * .28, .08, Z(640)); r.rotation.y = Math.PI / 2; g.add(r); }
      plant(X(1090), Z(390));
    } else if (type === 'shop') {
      // 店铺类型差异：便利店/典当行/理发店/古玩旧货市场
      if (id === 'convenience') {
        // 冷柜饮料排 + 热食柜 + 购物篮
        const fx = X(1072), fz = Z(380); box(g, .42, 2.05, 2.1, lam(0xd7ddda), fx, 1.03, fz); box(g, .05, 1.66, 1.86, bas(0xa8d8e0, { transparent: true, opacity: .48 }), fx - .23, 1.16, fz); for (let k = 0; k < 5; k++) for (let r = 0; r < 4; r++) { const col = [0xb84e45, 0x4d8c6a, 0xd8b45a, 0x557b9d, 0xe6dcc5, 0x9e5e87][(k + r) % 6]; const bt = cyl(g, .042, .048, .22 + (r % 2) * .05, lam(col), fx - .26, .55 + r * .34, fz - .68 + k * .34, 8); const cap = cyl(g, .02, .024, .055, lam(0xd9d2bc), fx - .26, .71 + r * .34 + (r % 2) * .025, fz - .68 + k * .34, 8); } box(g, .06, .36, 1.72, lam(0x606a6b), fx - .24, .19, fz); const cg = glowSprite(0x9ddbe4, 2.0, .26); cg.position.set(fx - .35, 1.2, fz); g.add(cg); dyn.glows.push({ sp: cg, base: .26, ph: 3.3 });
        for (let k = 0; k < 3; k++) { box(g, .42, .26, .34, lam(0xb34f45), X(760), .13 + k * .045, Z(628)); box(g, .36, .035, .28, lam(0x1d2427), X(760), .28 + k * .045, Z(628)); }
        box(g, .9, .76, .5, lam(0x8e9694), X(610), 1.2, Z(620)); box(g, .75, .06, .4, lam(0x505b5e), X(610), 1.06, Z(620)); for (let k = 0; k < 3; k++) box(g, .2, .18, .08, bas(0xdab361), X(610), 1.28, Z(610) - k * .1);
      } else if (id === 'barber') {
        // 理发镜、壁灯、理发椅、转灯
        for (const [mx, mz] of [[X(150), Z(380)], [X(150), Z(540)]]) { const mir = new T.Group(); mir.position.set(mx, 1.55, mz); mir.rotation.y = Math.PI / 2; g.add(mir); box(mir, 1.1, 1.55, .06, lam(0x3b2d25), 0, 0, 0); box(mir, .98, 1.42, .035, new T.MeshPhongMaterial({ color: 0xb7ccd2, shininess: 160, transparent: true, opacity: .72 }), 0, 0, .055); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; sph(mir, .05, bas(0xffe1a4), Math.cos(a) * .56, Math.sin(a) * .8, .085); const sp = glowSprite(0xffcf89, .55, .36); sp.position.set(Math.cos(a) * .56, Math.sin(a) * .8, .1); mir.add(sp); } }
        for (const cz of [Z(430), Z(575)]) { const ch = new T.Group(); ch.position.set(X(230), 0, cz); ch.rotation.y = Math.PI / 2; g.add(ch); box(ch, .72, .15, .68, lam(0x6b252b), 0, .56, 0); box(ch, .68, .68, .16, lam(0x5e2025), 0, .92, -.28); box(ch, .64, .12, .62, lam(0x7e3034), 0, .66, 0); for (const s of [-.26, .26]) { box(ch, .075, .08, .52, lam(0xa9b3b2), s, .85, .03); box(ch, .04, .4, .04, lam(0x9aa6a7), s, .65, .04); } cyl(ch, .045, .04, .22, lam(0x9caaa9), 0, .36, 0, 8); cyl(ch, .3, .32, .06, lam(0x9caaa9), 0, .09, 0, 16); }
        const pole = new T.Group(); pole.position.set(X(1070), 1.05, Z(640)); g.add(pole); cyl(pole, .06, .06, .95, lam(0xdcdcda), 0, 0, 0, 14); for (let k = 0; k < 6; k++) { const seg = cyl(pole, .068, .068, .145, lam(k % 2 ? 0xb23e3e : 0x3f6e9d), 0, -.4 + k * .16, 0, 16); seg.rotation.z = .3 + k * .4; seg.rotation.y = k * .5; } sph(pole, .095, lam(0xc6c8c5), 0, .53, 0); const glow = glowSprite(0xd9e9e6, .9, .2); glow.position.set(0, 0, 0); pole.add(glow);
      } else {
        // 古玩/典当：玻璃柜里的钟表、瓷器、首饰盒、留声机
        const cases = [[X(180), Z(520)], [X(400), Z(610)]]; for (const [cx, cz] of cases) { const sh = new T.Group(); sh.position.set(cx, 0, cz); g.add(sh); box(sh, 1.22, .8, .56, lam(0x48382b), 0, .42, 0); box(sh, 1.26, .07, .6, lam(0x896d47), 0, .86, 0); box(sh, 1.12, .055, .5, lam(0x9f3d34), 0, .92, 0); box(sh, 1.12, .45, .035, bas(0xd1e2df, { transparent: true, opacity: .22 }), 0, 1.17, .24); for (const s of [-.56, .56]) box(sh, .035, .45, .5, bas(0xb8d2cf, { transparent: true, opacity: .24 }), s, 1.17, 0); box(sh, 1.14, .035, .5, lam(0xb6955d), 0, 1.41, 0);
            for (let k = 0; k < 3; k++) { const item = k === 0 ? new T.Mesh(new T.TorusGeometry(.095, .022, 7, 16), lam(0xd2ad5b)) : k === 1 ? sph(sh, .09, lam(0x4a7c8a), 0, 0, 0, 1, 1.1, 1) : cyl(sh, .065, .09, .17, lam(0xd3c0a0), 0, 0, 0, 12); item.position.set(-.37 + k * .36, k === 1 ? 1.07 : 1.09, .02); item.rotation.x = k === 0 ? Math.PI / 2 : 0; sh.add(item); if (k === 1) { const lid = cyl(sh, .06, .1, .04, lam(0x3e6d7a), -.37 + k * .36, 1.17, .02, 12); sph(sh, .02, lam(0xcaa85e), -.37 + k * .36, 1.2, .02); } }
            for (let k = 0; k < 3; k++) box(sh, .26, .16, .045, lam(0x2e2420), -.38 + k * .38, .58, .29, 0, 0, 0); }
        const gram = new T.Group(); gram.position.set(X(1035), .95, Z(400)); g.add(gram); box(gram, .78, .22, .58, lam(0x3e2a21), 0, .11, 0); box(gram, .78, .26, .58, lam(0x563b2b), 0, .06, 0); const disc = cyl(gram, .21, .21, .025, lam(0x242120), 0, .24, .02, 22); disc.rotation.x = 0; const gr = new T.Mesh(new T.TorusGeometry(.34, .035, 7, 20), lam(0x9a7848)); gr.position.set(0, .32, 0); gr.rotation.x = Math.PI / 2; gram.add(gr); const gh = sph(gram, .17, lam(0xb28a52), .12, .39, -.02, 1, .8, .75); const gcup = sph(gram, .28, lam(0xbe985e), -.18, .44, 0, .8, .42, 1.3); gcup.rotation.z = .5; dyn.spinners.push({ obj: disc, speed: 2.2, ph: 0 });
        // 上方一台旧吊扇与天花文玩灯笼
        for (let k = 0; k < 3; k++) { const lr = X(230 + k * 75), lz = Z(330); cyl(g, .15, .15, .28, lam(0x8d292a), lr, 2.48, lz, 14); for (let j = 0; j < 3; j++) { const line = box(g, .02, .06, .02, lam(0xc59a55), lr, 2.31, lz, 0, 0, 0); } const tassel = box(g, .03, .34, .03, lam(0xc54a3f), lr, 2.08, lz); const gl = glowSprite(0xff9e61, 1.15, .3); gl.position.set(lr, 2.43, lz); g.add(gl); dyn.glows.push({ sp: gl, base: .3, ph: k * 1.4 }); }
      }
      // 通用：柜台收银机屏幕/小票机/购物袋/盆栽
      if (C[0]) { const crx = C[0].cx + .5, crz = C[0].cz + .12; box(g, .42, .32, .36, lam(0x272d30), crx, 1.26, crz); box(g, .36, .22, .045, lam(0x343d40), crx, 1.5, crz + .1, 0, -.22, 0); box(g, .31, .16, .03, bas(0x8cd6c5), crx, 1.5, crz + .135, 0, -.22, 0); for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) box(g, .048, .03, .025, lam(k === 4 && r === 1 ? 0xc35649 : 0xb2bcb8), crx - .16 + k * .08, 1.18 + r * .055, crz + .195); const crg = glowSprite(0x8ad9d0, .75, .25); crg.position.set(crx, 1.52, crz + .25); g.add(crg); dyn.glows.push({ sp: crg, base: .25, ph: 4 }); box(g, .16, .11, .13, lam(0xc9c4b7), crx - .45, 1.17, crz + .16); box(g, .13, .3, .02, lam(0xece5d2), crx - .45, 1.3, crz + .19, 0, 0, .04); }
    } else if (type === 'office') {
      // 办公桌配件、白板规划墙、饮水机、文件柜、打印机、植物与落地灯
      for (let i = 0; i < Math.min(3, C.length); i++) { const c = C[i]; if (c.py > 400) continue; box(g, .42, .05, .16, lam(0x242a2d), c.px, .86, c.py + .55); for (let k = 0; k < 4; k++) for (let r = 0; r < 2; r++) box(g, .05, .02, .045, lam(0x8e9998), c.px - .17 + k * .065, .89, c.py + .5 + r * .055); cyl(g, .04, .05, .09, lam(0xd1c8b7), c.px + .36, .9, c.py + .52, 10); box(g, .16, .44, .3, lam(0x4d443d), c.px + .62, 1.05, c.py + .03); for (let k = 0; k < 4; k++) box(g, .14, .065, .28, lam([0xc9bfa7, 0xd8cdb6, 0x7e7a6b, 0xdfd6bf][k]), c.px + .62, 1.02 - k * .004, c.py + .03); cyl(g, .035, .045, .22, lam(0x9f8658), c.px - .64, .94, c.py + .44, 8); cyl(g, .015, .015, .22, lam(0x9f8658), c.px - .64, 1.06, c.py + .44, 6); const dl = glowSprite(0xffd59a, .7, .35); dl.position.set(c.px - .64, 1.02, c.py + .5); g.add(dl); dyn.glows.push({ sp: dl, base: .35, ph: i }); }
      // 墙面规划白板（北墙 x -5.0 略下移到 1.52, 现有挂画会重叠 -> 改放到东墙或西墙）; 东墙软木板
      const wb = new T.Group(); wb.position.set(X(1119), 1.54, Z(470)); wb.rotation.y = -Math.PI / 2; g.add(wb); box(wb, 2.3, 1.26, .06, lam(0x8b8f8c), 0, 0, 0); box(wb, 2.16, 1.12, .035, lam(0xe2e6df), 0, 0, .045);
      const noteCols = [0xe6c873, 0xc9857b, 0x86b7c8, 0xdfd7b9, 0x9bb38e]; for (let k = 0; k < 12; k++) { const nx2 = -.84 + (k % 6) * .33, ny2 = .26 - Math.floor(k / 6) * .38; box(wb, .22, .22, .022, lam(noteCols[k % 5]), nx2, ny2, .075, (k % 3 - 1) * .06); sph(wb, .015, lam(0xb74d44), nx2, ny2 + .07, .09, 1, 1, 1); }
      for (let k = 0; k < 3; k++) { wb.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(-.86, .1 - k * .11, .07), new T.Vector3(-.55, .17 - k * .08, .07), new T.Vector3(-.24, .08 - k * .11, .07), new T.Vector3(.02, .15 - k * .08, .07)]), new T.LineBasicMaterial({ color: 0x9d4f49 }))); }
      // 饮水机、打印机、盆栽
      const wx = X(170), wz = Z(590); box(g, .4, .96, .36, lam(0xd5d9d4), wx, .48, wz); cyl(g, .19, .23, .5, lam(0x9acbd8, { transparent: true, opacity: .46 }), wx, 1.26, wz, 14); box(g, .24, .34, .1, lam(0x465156), wx, .82, wz + .21); for (const s of [-.065, .065]) { const tap = cyl(g, .035, .035, .04, lam(s < 0 ? 0x4589ab : 0xb54a43), wx + s, .88, wz + .27, 8); tap.rotation.x = Math.PI / 2; }
      const prx = X(1015), prz = Z(610); box(g, 1.05, .38, .55, lam(0xcdd4d1), prx, .38, prz); box(g, .45, .055, .42, lam(0x6e7b7c), prx, .62, prz + .04); box(g, .3, .025, .38, lam(0xe9e4d0), prx, .655, prz + .06); box(g, 1.05, .06, .55, lam(0x899596), prx, .61, prz);
      plant(X(1085), Z(560)); plant(X(140), Z(515)); floorLamp(X(990), Z(565), 0xffcb88);
    } else if (type === 'school') {
      // 课桌椅、黑板报与粉笔、书包、讲台地球仪、奖杯柜、吊灯
      for (let row = 0; row < 2; row++) for (let k = 0; k < 6; k++) { const px = X(250 + k * 135), py = Z(195 + row * 60); box(g, .46, .07, .44, lam(0x5a4332), px, .48, py + .52); box(g, .46, .5, .07, lam(0x5a4332), px, .74, py + .72); for (const s of [-.19, .19]) { box(g, .05, .48, .05, lam(0x2b2520), px + s, .24, py + .52); box(g, .05, .9, .05, lam(0x2b2520), px + s, .45, py + .72); } if ((k + row) % 2 === 0) box(g, .26, .06, .19, lam(0xd8c8a6), px, .825, py + .02, .06); if ((k + row * 2) % 3 === 0) { box(g, .38, .5, .22, lam([0x3e5869, 0x7c4e45, 0x555e4d][k % 3]), px + .55, .27, py + .54, -.15, 0, .03); box(g, .035, .3, .04, lam(0x3e342a), px + .55, .58, py + .49); } }
      // 黑板粉笔字/图画
      for (let k = 0; k < 5; k++) { const ch = signMesh({ text: '益民私立学院', size: 48, w: 520, h: 82, bg: 'transparent', border: false, color: 'rgba(216,220,203,.68)', mw: 3.2, mh: .48 }); ch.position.set(-.3, 2.37 - k * .01, Z(82) + .115); if (k === 0) g.add(ch); }
      box(g, 7.8, .085, .16, lam(0x77624b), 0, 1.05, Z(84) + .18); for (let k = 0; k < 4; k++) box(g, .13, .045, .045, lam([0xf0e6ce, 0xe0b598, 0xc7d7dd, 0xe6d38e][k]), -1.5 + k * .32, 1.1, Z(84) + .2); box(g, 1.2, .04, .12, lam(0x6a533d), 0, 2.88, Z(82) + .14);
      const globe = sph(g, .21, lam(0x496f82), X(870), 1.24, Z(500), 1, 1, 1); for (let k = 0; k < 5; k++) sph(g, .065, lam(0x7d9264), X(870) + Math.cos(k * 1.3) * .11, 1.24 + Math.sin(k * 1.9) * .09, Z(500) + Math.sin(k * 1.3) * .14, 1.2, .7, .25); const gr = new T.Mesh(new T.TorusGeometry(.24, .018, 6, 24), lam(0xb7985b)); gr.position.set(X(870), 1.24, Z(500)); gr.rotation.y = .4; g.add(gr); cyl(g, .035, .04, .58, lam(0x4b372a), X(870), .48, Z(500), 8); cyl(g, .19, .22, .055, lam(0x392b21), X(870), .18, Z(500), 14);
      // 奖杯柜与书包、纸飞机
      shelf(1050, 380, 1118, 530, 1.95, 0x5d4532, 'goods'); for (let k = 0; k < 3; k++) { const tx = X(1080), tz = Z(412 + k * 36); cyl(g, .075, .095, .06, lam(0x33291f), tx, 1.91, tz, 12); cyl(g, .025, .035, .17, lam(0xd5b258), tx, 2.01, tz, 8); sph(g, .095, lam(0xe1bc62), tx, 2.14, tz, 1, 1.25, .9); for (const s of [-1, 1]) { const h = new T.Mesh(new T.TorusGeometry(.085, .018, 6, 12, Math.PI), lam(0xd9b35c)); h.position.set(tx + s * .1, 2.14, tz); h.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; g.add(h); } }
      for (const px of [X(420), X(1100)]) box(g, .24, .45, .16, lam(px < 0 ? 0x3f586b : 0x7c4b43), px, .23, Z(635), 0, 0, .16); for (const [mx, mz] of [[-4, .6], [4, .8], [-.3, 4.2], [4.6, 4.0]]) pendant(mx, mz, 0xffe0ac, { style: 'industrial', drop: .52, shade: 0x4a4138, opacity: .3, light: mx === -.3 ? .18 : 0 });
      plant(X(1050), Z(640));
    } else if (type === 'theater') {
      // 舞台帷幕、脚灯、顶光桁架、观众座椅排、海报、红毯
      if (C[0]) {
        // 修正舞台幕布位置：全部落在舞台内（x -7.6..2.6m）
        for (let k = 0; k < 7; k++) { const cx = -6.9 + k * 1.55; const fold = cyl(g, .08, .19, 2.78, lam(k % 2 ? 0x7e202d : 0x6e1a25), cx, 2.0, Z(126), 9); fold.scale.z = .65; }
        box(g, 10.5, .26, .28, lam(0x9a6d3f), -2.5, 2.92, Z(126)); for (let k = 0; k < 6; k++) { const sw = sph(g, .42, lam(k % 2 ? 0x86232f : 0x741d28), -6.6 + k * 1.65, 2.73, Z(126) + .12, 1.55, .46, .4); }
        for (let k = 0; k < 9; k++) { const fl = sph(g, .07, bas(0xffe4a1), X(265 + k * 66), .72, Z(255) + .12, 1.15, .75, .7); const gl = glowSprite(0xffcf86, .62, .36); gl.position.set(X(265 + k * 66), .72, Z(255) + .15); g.add(gl); dyn.glows.push({ sp: gl, base: .36, ph: k * 1.3 }); }
        // 顶部灯光桁架与聚光束
        box(g, 10.2, .14, .14, lam(0x2f3033), -2.5, 2.94, Z(190)); for (let k = 0; k < 5; k++) { const lx = -6.8 + k * 2.15; cyl(g, .09, .13, .22, lam(0x202428), lx, 2.73, Z(190), 12).rotation.x = 1.0; const gl = glowSprite(k % 2 ? 0xffb88a : 0x9fd1ed, 1.8, .27); gl.position.set(lx, 2.45, Z(195)); g.add(gl); dyn.glows.push({ sp: gl, base: .27, ph: k }); }
      }
      // 观众席两列
      for (let row = 0; row < 3; row++) { for (let k = 0; k < 4; k++) { const sx = X(900 + k * 42), sz = Z(180 + row * 76); box(g, .74, .16, .62, lam(row % 2 ? 0x683238 : 0x5c2b31), sx, .58, sz); box(g, .74, .7, .16, lam(row % 2 ? 0x7d3b40 : 0x6c3037), sx, .86, sz - .27); box(g, .74, .42, .08, lam(0x422326), sx, .46, sz - .3); for (const s of [-.3, .3]) box(g, .075, .54, .5, lam(0x2a1a1b), sx + s, .3, sz + .02); } }
      // 红毯走道、隔离柱与金绳
      floorPlane(g, 2.25, 15.4, lam(0x671f27), 0, .0128, Z(450)); for (const s of [-1, 1]) { const trim = floorPlane(g, .085, 15.4, lam(0xc29a56), s * 1.1, .016, Z(450)); }
      for (const bz of [Z(420), Z(520), Z(620)]) for (const s of [-1, 1]) { const sx = s * 1.4; cyl(g, .035, .04, .92, lam(0xb89658), sx, .47, bz, 10); sph(g, .075, lam(0xd0ac63), sx, .96, bz); const rope = cyl(g, .025, .025, .95, lam(0x8e2b35), sx, .82, bz + .5, 8); rope.rotation.x = Math.PI / 2 - .12; }
      box(g, 2.2, 1.52, .16, lam(0x1d1b1c), X(1090), 1.75, Z(500)); const poster1 = signMesh({ lines: [{ text: '血色黎明', size: 70, color: '#e8c790' }, { text: '今晚上演 · 第 1 场', size: 34, color: 'rgba(230,200,160,.7)' }], w: 280, h: 180, bg: '#2b1719', border: 'rgba(220,170,100,.6)', mw: 1.2, mh: .78 }); poster1.position.set(X(1090) - .09, 1.75, Z(500)); poster1.rotation.y = Math.PI / 2; g.add(poster1);
      plant(X(1060), Z(610));
    } else if (type === 'studio') {
      // 反光伞/柔光箱、收音杆、化妆灯泡镜、导演椅、开机板、地面标记与灯架
      for (const [sxPx, szPx, col] of [[360, 260, 0xffe1b1], [460, 490, 0xcfe8ff], [900, 420, 0xffc5a8]]) {
        const lx = X(sxPx), lz = Z(szPx); cyl(g, .025, .03, 1.52, lam(0x23292d), lx, .76, lz, 8); for (let k = 0; k < 3; k++) { const ft = box(g, .035, .035, .45, lam(0x2b3338), lx + Math.cos(k * 2.094) * .13, .16, lz + Math.sin(k * 2.094) * .13, k * 2.094, 0, .24); } cyl(g, .045, .06, .2, lam(0x1a2024), lx, 1.52, lz, 10); const boxL = box(g, .56, .56, .14, lam(0x23282c), lx, 1.76, lz, 0, .25, -.1); const panel = box(g, .46, .46, .03, bas(col), lx, 1.76, lz + .085, 0, .25, -.1); const gl = glowSprite(col, 2.2, .38); gl.position.set(lx, 1.76, lz + .25); g.add(gl); dyn.glows.push({ sp: gl, base: .38, ph: sxPx });
      }
      // 收音 boom
      const bx = X(710), bz = Z(350); cyl(g, .03, .04, 2.45, lam(0x252a2e), bx, 1.23, bz, 8); const boom = cyl(g, .022, .026, 2.6, lam(0x2b3338), bx, 2.38, bz + .2, 8); boom.rotation.x = 1.18; boom.rotation.z = .32; sph(g, .085, lam(0x454b4c), bx - .4, 2.06, bz + 1.22, .85, 1.45, .95); cyl(g, .012, .012, 1.6, lam(0x1b1f22), bx - .25, 2.2, bz + .9, 5).rotation.x = .5;
      // 化妆镜（东墙）与灯泡
      const mv = new T.Group(); mv.position.set(X(1110), 1.6, Z(360)); mv.rotation.y = -Math.PI / 2; g.add(mv); box(mv, 1.5, 1.15, .08, lam(0x3b2d25), 0, 0, 0); box(mv, 1.3, .95, .04, new T.MeshPhongMaterial({ color: 0xaac5cf, shininess: 150, transparent: true, opacity: .7 }), 0, 0, .06); for (let k = 0; k < 10; k++) { const bx2 = k < 5 ? -.65 + k * .325 : k < 7 ? (k === 5 ? .74 : -.74) : -.65 + (k - 7) * .65; const by = k < 5 ? .6 : k < 7 ? -.1 : -.6; sph(mv, .045, bas(0xffe1a2), bx2, by, .105); if (k % 2 === 0) { const gl = glowSprite(0xffd394, .6, .36); gl.position.set(bx2, by, .12); mv.add(gl); } }
      // 导演椅
      const dcx = X(790), dcz = Z(580); for (const s of [-.27, .27]) { const leg = box(g, .04, .86, .04, lam(0x5d4634), dcx + s * .6, .44, dcz, 0, .1, s * .2); } box(g, .58, .07, .52, lam(0x2d3338), dcx, .55, dcz); box(g, .58, .44, .07, lam(0x353d43), dcx, .88, dcz - .24, 0, -.1, 0); for (const s of [-1, 1]) box(g, .045, .045, .48, lam(0x5d4634), dcx + s * .3, .86, dcz);
      // 开机板与地面标记
      const clx = X(600), clz = Z(510); box(g, .04, .04, .66, lam(0x6c533c), clx, .045, clz); box(g, .34, .05, .16, lam(0x1c2022), clx, .026, clz); box(g, .035, .24, .3, lam(0x1b1d1f), clx + .12, .14, clz - .1); box(g, .36, .065, .18, lam(0x242729), clx, .31, clz - .11, 0, 0, .02); for (let k = 0; k < 4; k++) box(g, .075, .065, .185, lam(0xe9e1cf), clx - .13 + k * .085, .31, clz - .11, 0, 0, .26); const clg = glowSprite(0x9bd7e3, .7, .18); clg.position.set(clx, .3, clz); g.add(clg);
      for (const [mx, mz] of [[-2.0, 1.4], [1.6, 1.9], [-1.3, 3.5]]) { const mark = box(g, .36, .012, .045, lam(0xd6c169, { transparent: true, opacity: .8 }), mx, .02, mz, .8); const mark2 = box(g, .045, .012, .36, lam(0xd6c169, { transparent: true, opacity: .8 }), mx, .02, mz, .8); }
      plant(X(1060), Z(630));
    } else if (type === 'lab') {
      // 实验玻璃器皿、服务器机柜 LED、白板公式、机械臂、危险标识与顶部管线
      for (let i = 0; i < 3; i++) { const c = C[i]; if (!c) continue; for (let k = 0; k < 4; k++) { const bx = c.px - .8 + k * .55, bz = c.cz + .25; const kind = (i + k) % 4; if (kind === 0) { const flask = sph(g, .105, bas([0x86dfd2, 0x8fd2e8, 0xd7c27a, 0xb0e0a0][(i + k) % 4], { transparent: true, opacity: .62 }), bx, 1.1, bz, .9, 1.25, .9); cyl(g, .035, .045, .2, lam(0x9cbdc2, { transparent: true, opacity: .55 }), bx, 1.23, bz, 10); cyl(g, .03, .035, .08, lam(0x9cbdc2, { transparent: true, opacity: .55 }), bx, 1.38, bz, 10); } else if (kind === 1) { cyl(g, .065, .065, .22, lam(0xb2d5d8, { transparent: true, opacity: .5 }), bx, 1.09, bz, 12); cyl(g, .058, .058, .05, bas(0xc27867, { transparent: true, opacity: .7 }), bx, 1.03, bz, 12); } else if (kind === 2) { for (let j = 0; j < 3; j++) { const tube = cyl(g, .025, .025, .2, lam([0x85d8bf, 0xdeaf7a, 0x7fb7de][j]), bx - .07 + j * .07, 1.14, bz, 8); sph(g, .026, bas(0xe7d6ab, { transparent: true, opacity: .5 }), bx - .07 + j * .07, 1.23, bz, 1, 1.5, 1); } cyl(g, .1, .1, .055, lam(0x6e807e), bx, .95, bz, 12); } else { box(g, .26, .3, .22, lam(0x4e5b5f), bx, 1.07, bz); box(g, .18, .12, .03, bas(0x96e0bc), bx, 1.1, bz + .13); box(g, .18, .04, .03, lam(0x232c2f), bx, 1.0, bz + .13); } } }
      // 服务器机柜（东墙）
      for (const [px, pz] of [[X(1085), Z(390)], [X(1085), Z(500)]]) { box(g, .68, 2.3, .64, lam(0x1d262d), px, 1.16, pz); box(g, .035, 2.05, .5, lam(0x142027), px - .35, 1.17, pz); for (let r = 0; r < 11; r++) { box(g, .025, .1, .46, lam(r % 2 ? 0x26363e : 0x1d2b31), px - .37, .28 + r * .17, pz); for (let k = 0; k < 3; k++) { const led = box(g, .025, .028, .03, bas([0x6fe0b0, 0x78c9e8, 0xf0b45a][(r + k) % 3]), px - .39, .29 + r * .17, pz - .17 + k * .06); dyn.effects.push({ type: 'blink', obj: led, ph: r * .7 + k * 2.1, speed: 2 + (r + k) % 4 }); } } }
      // 白板公式（西墙）
      const wb = new T.Group(); wb.position.set(X(83), 1.62, Z(470)); wb.rotation.y = Math.PI / 2; g.add(wb); box(wb, 1.9, 1.15, .055, lam(0x8b8f8c), 0, 0, 0); box(wb, 1.76, 1.0, .03, lam(0xe3e7e1), 0, 0, .045); for (let k = 0; k < 5; k++) { box(wb, .85 - k * .1, .03, .02, lam(k === 3 ? 0xbb564a : 0x455a6a), -.38 + (k % 2) * .16, .35 - k * .16, .08); } for (let k = 0; k < 3; k++) { const ring = new T.Mesh(new T.TorusGeometry(.12 - k * .02, .018, 6, 18), new T.LineBasicMaterial({ color: 0x5b7180 })); ring.position.set(.47, .24 - k * .18, .08); wb.add(ring); }
      // 机械臂原型（已移至右侧生成器旁）
      const rbx = X(510), rbz = Z(430); cyl(g, .26, .3, .14, lam(0x39484e), rbx, .08, rbz, 16); const arm1 = cyl(g, .095, .13, .95, lam(0xb7c5c2), rbx, .6, rbz, 12); arm1.rotation.z = -.42; cyl(g, .13, .13, .17, lam(0x50666b), rbx - .19, 1.06, rbz, 12); const arm2 = cyl(g, .07, .095, .8, lam(0xa8b9b8), rbx - .52, 1.27, rbz + .08, 12); arm2.rotation.z = 1.05; arm2.rotation.x = .18; sph(g, .105, lam(0xd06d5a), rbx - .86, 1.26, rbz + .18); for (let k = 0; k < 3; k++) { const finger = box(g, .13, .03, .035, lam(0x35454b), rbx - .98, 1.26 + (k - 1) * .065, rbz + .18, 0, 0, (k - 1) * .26); } // 机械臂
      // 顶部线槽与冷光管
      box(g, 25.6, .1, .16, lam(0x262e33), 0, 2.92, Z(260)); box(g, 25.6, .075, .12, lam(0x8b5b4e), 0, 2.88, Z(260) + .15); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const cl = box(g, .035, .035, .62, lam([0x70a7b0, 0x486d78, 0xb4765f][(k + (s > 0 ? 1 : 0)) % 3]), -10 + k * 2.8, 2.89, Z(260) + s * .24, 0, 0, 0); }
      box(g, .38, .32, .055, lam(0xd7b94c), X(150), 2.0, Z(380)); box(g, .055, .22, .06, lam(0x242321), X(150), 2.0, Z(380) + .03); box(g, .055, .055, .06, lam(0x242321), X(150), 2.08, Z(380) + .03); sph(g, .03, lam(0x242321), X(150), 1.95, Z(380) + .035); plant(X(1100), Z(640));
    } else if (type === 'warehouse') {
      // 高位托盘货架、悬挂工矿灯、托盘、手推车、黄色警示线与管道
      for (const side of [-1, 1]) { const px = side * 12.55; for (let k = 0; k < 4; k++) { const pz = -4.6 + k * 2.5; box(g, .11, 3.0, .11, lam(0x526778), px, 1.5, pz); box(g, .11, 3.0, .11, lam(0x526778), px, 1.5, pz + 1.15); for (let r = 0; r < 4; r++) { box(g, .78, .075, 1.26, lam(0xd0a155), px, .22 + r * .72, pz + .57); if (r < 2) box(g, .62, .46, 1.0, lam(r % 2 ? 0x8c6c4a : 0x77614d), px, .5 + r * .72, pz + .57); } } }
      for (const [px, pz] of [[X(360), Z(530)], [X(410), Z(560)]] ) { box(g, 1.3, .12, .95, lam(0x8b6a47), px, .07, pz); box(g, 1.18, .06, .82, lam(0xb18c5e), px, .16, pz); for (let k = 0; k < 3; k++) box(g, .3, .035, .8, lam(0x4a3425), px - .38 + k * .38, .2, pz); }
      // 手推车
      const htx = X(640), htz = Z(620), ht = new T.Group(); ht.position.set(htx, 0, htz); ht.rotation.y = -.35; g.add(ht); box(ht, .64, .055, .42, lam(0x8f9c9c), 0, .22, 0); for (const s of [-.28, .28]) { const wh = cyl(ht, .1, .1, .06, lam(0x171c1e), s, .11, .2, 12); wh.rotation.z = Math.PI / 2; } for (const s of [-.28, .28]) { const rail = box(ht, .045, 1.15, .045, lam(0xc79c54), s, .68, -.18, 0, -.18, 0); } box(ht, .6, .045, .045, lam(0xc79c54), 0, 1.24, -.35); box(ht, .58, .5, .34, lam(0x866548), 0, .52, .02); box(ht, .56, .36, .32, lam(0x70543d), 0, .95, .03);
      // 落地电箱/排风管/黄色通道线/悬挂灯
      box(g, .5, .95, .32, lam(0x6c7675), X(160), .5, Z(430)); box(g, .42, .06, .36, lam(0x343f42), X(160), .99, Z(430)); for (let k = 0; k < 6; k++) box(g, .04, .15, .02, lam(0x202829), X(160) - .15 + k * .06, .51, Z(430) + .17); box(g, 25.5, .36, .42, lam(0x454d4e), 0, 2.82, Z(420)); for (let k = 0; k < 8; k++) { const cuff = new T.Mesh(new T.TorusGeometry(.26, .025, 6, 18), lam(0x707a79)); cuff.position.set(-11 + k * 3.1, 2.82, Z(420)); cuff.rotation.y = Math.PI / 2; g.add(cuff); }
      for (const s of [-1, 1]) { const stripe = floorPlane(g, .1, 9.6, lam(0xd2ad4e, { transparent: true, opacity: .7 }), s * 2.25, .014, Z(540)); }
      for (const lx of [-4.2, .4, 4.8]) pendant(lx, 1.6, 0xffcb8c, { style: 'industrial', drop: .58, shade: 0x3c4648, opacity: .35, light: lx === .4 ? .28 : 0, size: 2.6 });
      for (let k = 0; k < 5; k++) { const chain = cyl(g, .022, .022, .7 + k * .12, lam(0x4b5355), X(930 + k * 15), 2.42 - k * .06, Z(170 + k * 30), 6); }
      plant(X(1090), Z(595));
    } else if (type === 'station') {
      // 吊扇、候车长椅细节、排队栏杆、售票玻璃、自动售货机、行李、垃圾桶、绿植
      ceilingFan(-3.8, 1.6, 0xffcf8e); ceilingFan(3.8, 1.6, 0xffcf8e); ceilingFan(0, 4.3, 0xffcf8e);
      for (let i = 0; i < 2; i++) if (C[i]) { const c = C[i]; box(g, c.w, .09, .47, lam(0x6f787e), c.cx, .69, c.cz, 0, 0, 0); box(g, c.w, .16, .07, lam(0x566166), c.cx, .61, c.cz + .25); for (let k = 0; k < 3; k++) { box(g, c.w * .29, .09, .4, lam(0x7c8990), c.cx - c.w * .32 + k * c.w * .32, .76, c.cz); box(g, c.w * .29, .26, .07, lam(0x606d74), c.cx - c.w * .32 + k * c.w * .32, .9, c.cz - .23, 0, -.15, 0); } for (const s of [-1, 1]) { box(g, c.w, .06, .52, lam(0x343c41), c.cx, 1.02, c.cz - .26); box(g, .07, .38, .07, lam(0x353d41), c.cx + s * c.w * .47, .82, c.cz - .26); } }
      // 排队栏杆（中央靠近售票处）
      for (let k = 0; k < 4; k++) { const px = X(720 + k * 60), pz = Z(380); cyl(g, .035, .04, .95, lam(0xc7a661), px, .48, pz, 10); sph(g, .065, lam(0xd5b56d), px, .98, pz); if (k < 3) { const rope = cyl(g, .025, .025, 1.28, lam(0x8e3039), px + .3, .85, pz, 8); rope.rotation.z = Math.PI / 2 - .18; } }
      // 自动售货机（西墙 x -11.8, z 1.0）— 面向室内
      const vx = X(118), vz = Z(450); box(g, 1.15, 1.95, .64, lam(0x315667), vx, .98, vz); box(g, .92, 1.22, .045, bas(0xaadbe1, { transparent: true, opacity: .42 }), vx + .17, 1.3, vz + .335); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) box(g, .11, .2, .06, lam([0xd56e58, 0xe3c06b, 0x7bb297, 0xe9dfc8, 0x7d80b1][(r + k) % 5]), vx - .14 + k * .16, .8 + r * .26, vz + .36); box(g, .92, .28, .06, lam(0x182326), vx, .55, vz + .345); for (let k = 0; k < 3; k++) box(g, .18, .035, .05, lam(0xb8c4c1), vx - .28 + k * .24, .95, vz + .36); const vg = glowSprite(0x9cdbe5, 2.1, .28); vg.position.set(vx + .17, 1.3, vz + .5); g.add(vg); dyn.glows.push({ sp: vg, base: .28, ph: 2.6 });
      // 行李、垃圾桶、线路图与盆栽
      for (const [px, pz, col] of [[X(1035), Z(590), 0x7d4d3e], [X(410), Z(560), 0x466371]]) { box(g, .46, .66, .3, lam(col), px, .34, pz, .14); box(g, .32, .08, .16, lam(0x232729), px, .73, pz + .02); for (const s of [-.15, .15]) { const wh = cyl(g, .055, .055, .045, lam(0x16191a), px + s, .055, pz + .12, 10); wh.rotation.z = Math.PI / 2; } box(g, .26, .26, .04, lam(0xd2bf96), px + .02, .4, pz - .16); }
      for (const px of [X(950), X(760)]) { cyl(g, .19, .22, .62, lam(0x485a58), px, .31, Z(675), 14); cyl(g, .21, .22, .07, lam(0x2f3a3b), px, .65, Z(675), 14); sph(g, .19, lam(0x303b3d), px, .69, Z(675), 1, .35, 1); }
      const mapB = new T.Group(); mapB.position.set(X(1090), 1.86, Z(580)); mapB.rotation.y = -Math.PI / 2; g.add(mapB); box(mapB, 2.0, 1.16, .06, lam(0x2d3c40), 0, 0, 0); box(mapB, 1.84, 1.0, .035, lam(0xd9d2b7), 0, 0, .05); for (let k = 0; k < 4; k++) { const line = box(mapB, 1.58, .022, .02, lam([0xb95447, 0x4f8b99, 0xccaa58, 0x6e8c63][k]), 0, .3 - k * .15, .08, 0, 0, k % 2 ? .07 : -.12); for (let j = 0; j < 4; j++) { const dot = sph(mapB, .028, lam(0x7e3230), -.65 + j * .36 + (k % 2) * .1, .3 - k * .15 + (k % 2 ? .09 : 0), .1, 1, 1, 1); } }
      plant(X(1070), Z(640));
    } else {
      // 其它商业店铺/通用补充：吊灯、盆栽
      pendant(-3.2, 2.0, 0xffc987, { style: 'shade', drop: .58, opacity: .32 }); pendant(3.2, 2.0, 0xffc987, { style: 'shade', drop: .58, opacity: .32 });
    }
    // individual types: 额外局部收尾（此函数调用在下方统一声明）
    function paintStripe(x, z, width) { floorPlane(g, width, .14, lam(0xd1ae4f, { transparent: true, opacity: .78 }), x, .013, z); }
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
      if (dyn.townfolk) dyn.townfolk.forEach(n => { n.obj.position.y = Math.sin(sec * 1.5 + n.ph) * .012; });
      dyn.glows.forEach(gl => { const p = .88 + .12 * Math.sin(sec * 2.1 + gl.ph); gl.sp.material.opacity = gl.base * p; });
      dyn.lights.forEach((l, i) => { l.intensity = (l.userData.baseI != null ? l.userData.baseI : (i ? .45 : 1.15)) * (.96 + .04 * Math.sin(sec * 3.1 + i)); });
      dyn.spinners.forEach(s => { s.obj.rotation.y = sec * s.speed + (s.ph || 0); });
      dyn.clocks.forEach(c => { c.hand.rotation.z = .65 + Math.sin(sec * .55 + c.len * 12) * .26; });
      for (const a of dyn.effects) {
        if (a.type === 'tv') {
          a.obj.children.forEach((m, i) => { m.visible = i < 2 || Math.sin(sec * 9 + i * 1.7 + a.ph) > -.55; m.position.x = Math.sin(sec * 12 + i + a.ph) * .012; });
          if (a.glow) a.glow.material.opacity = .23 + .07 * Math.sin(sec * 8 + a.ph) + (Math.sin(sec * 23 + a.ph) > .985 ? .1 : 0);
        } else if (a.type === 'ring') {
          a.obj.rotation.z = sec * .45; a.obj.scale.setScalar(1 + .045 * Math.sin(sec * 2.6 + a.ph)); a.obj.material.opacity = .78 + .2 * Math.sin(sec * 2.6);
        } else if (a.type === 'flame') {
          a.obj.scale.y = 1.55 + .34 * Math.sin(sec * 8 + a.ph) + .12 * Math.sin(sec * 14.3 + a.ph * 2); a.obj.scale.x = .78 + .12 * Math.sin(sec * 6 + a.ph); a.obj.position.y = .08 + Math.sin(sec * 6.4 + a.ph) * .035; a.obj.material.opacity = .62 + .2 * Math.sin(sec * 9 + a.ph);
        } else if (a.type === 'fireLight') {
          a.light.intensity = a.base * (.8 + .18 * Math.sin(sec * 9 + a.ph) + .06 * Math.sin(sec * 17 + a.ph)); a.sp.material.opacity = a.baseSp * (.86 + .14 * Math.sin(sec * 8 + a.ph));
        } else if (a.type === 'steam') {
          a.sp.material.opacity = a.base * (.7 + .3 * Math.sin(sec * .8 + a.ph)); a.sp.position.y = 1.92 + Math.sin(sec * .6 + a.ph) * .08; a.sp.scale.set(1.2 + .18 * Math.sin(sec * .9 + a.ph), 1.8 + .24 * Math.sin(sec * .7 + a.ph), 1);
        } else if (a.type === 'weld') {
          a.sp.material.opacity = Math.sin(sec * 17 + a.ph) * Math.sin(sec * 5.3) > .2 ? .62 : .04;
        } else if (a.type === 'blink') {
          if (a.obj.material) { a.obj.material.transparent = true; a.obj.material.opacity = Math.sin(sec * a.speed + a.ph) > 0 ? .96 : .15; }
        }
      }
    }
    return { id: 'indoor', group: g, update, dyn, interior: I };
  };
  window.Game3DKit = window.Game3DKit || {};
  window.Game3DKit.indoor = { ipos, IS };
})();
