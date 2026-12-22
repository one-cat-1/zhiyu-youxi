/* ============================================================
   完美人生：一号公寓 — 2D 绘制工具与场景缓存
   ============================================================ */
/* >>CODE-MAP 由 tools/code-map.mjs 生成，勿手改；改完代码重跑 node tools/code-map.mjs
   行号：373 行 · 分区 0 · 小节 4 · 函数 25
   ── 小节 ──────────────────────────────────────────────────────
   基础工具 23 · 角色/物件静态绘制 106 · 树木 / 路灯 / 长椅 295 · 构建与导出 350
   ── 函数 ──────────────────────────────────────────────────────
   mk 24 · hash 25 · rng 26 · clamp 35 · rr 36 · fillRR 44 · strokeRR 49 · hexToRgb 52 · rgba 58 · mix 63 · txt 67
   line 80 · ellipse 83 · glow 89 · drawPuddle 95 · drawTank 107 · drawAC 118 · drawApartment 131 · drawShop 214
   drawTree 296 · drawLampStatic 328 · drawBench 341 · registerInterior 352 · buildAll 353
   window.GameRenderCore 365
   <<CODE-MAP */
(function () {
  'use strict';
  const D = window.GameData;
  const W = D.W, H = D.H, TAU = Math.PI * 2;
  const caches = {};
  const interiorDrawers = {};
  const SERIF = '"KaiTi","STKaiti","SimSun",serif';
  const SANS = '"Microsoft YaHei","PingFang SC",sans-serif';

  // ---------------- 基础工具 ----------------
  function mk(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; }
  function hash(a, b) { const v = Math.sin(a * 127.1 + (b || 0) * 311.7) * 43758.5453; return v - Math.floor(v); }
  function rng(seed) {
    let s = seed | 0;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rr(c, x, y, w, h, r) {
    const rad = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + rad, y); c.lineTo(x + w - rad, y); c.quadraticCurveTo(x + w, y, x + w, y + rad);
    c.lineTo(x + w, y + h - rad); c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    c.lineTo(x + rad, y + h); c.quadraticCurveTo(x, y + h, x, y + h - rad);
    c.lineTo(x, y + rad); c.quadraticCurveTo(x, y, x + rad, y); c.closePath();
  }
  function fillRR(c, x, y, w, h, r, fill, stroke, lw) {
    rr(c, x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function strokeRR(c, x, y, w, h, r, stroke, lw) {
    rr(c, x, y, w, h, r); c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke();
  }
  function hexToRgb(hex) {
    if (hex.startsWith('rgb')) return hex;
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgba(hex, a) {
    const rgb = hexToRgb(hex);
    if (typeof rgb === 'string') return rgb;
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  }
  function mix(hexA, hexB, t) {
    const a = hexToRgb(hexA), b = hexToRgb(hexB);
    return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
  }
  function txt(c, text, x, y, opt) {
    opt = opt || {};
    c.save();
    c.font = `${opt.weight || 400} ${opt.size || 16}px ${opt.font || SANS}`;
    c.fillStyle = opt.color || '#ebe4d5';
    c.textAlign = opt.align || 'center'; c.textBaseline = opt.baseline || 'middle';
    if (opt.alpha !== undefined) c.globalAlpha *= opt.alpha;
    if (opt.spacing) c.letterSpacing = opt.spacing + 'px';
    if (opt.stroke) { c.strokeStyle = opt.stroke; c.lineWidth = opt.strokeW || 3; c.lineJoin = 'round'; c.strokeText(text, x, y); }
    if (opt.shadow) { c.shadowColor = opt.shadow; c.shadowBlur = opt.blur || 10; }
    c.fillText(text, x, y);
    c.restore();
  }
  function line(c, x1, y1, x2, y2, color, lw) {
    c.save(); c.strokeStyle = color; c.lineWidth = lw || 1; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
  }
  function ellipse(c, x, y, rx, ry, fill, stroke, lw) {
    c.save(); c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
    c.restore();
  }
  function glow(c, x, y, r, color, alpha) {
    if (r <= 0 || alpha <= 0) return;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(color, alpha)); g.addColorStop(0.45, rgba(color, alpha * 0.38)); g.addColorStop(1, rgba(color, 0));
    c.save(); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
  }
  function drawPuddle(c, x, y, rx, ry, tint) {
    c.save();
    const g = c.createRadialGradient(x - rx * 0.2, y - ry * 0.3, 1, x, y, rx);
    g.addColorStop(0, rgba(tint || '#628696', 0.23)); g.addColorStop(0.7, rgba(tint || '#38566b', 0.13)); g.addColorStop(1, 'rgba(10,20,30,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(175,215,228,.10)'; c.lineWidth = 1.4;
    c.beginPath(); c.ellipse(x - rx * 0.08, y - ry * 0.06, rx * 0.64, ry * 0.55, 0, Math.PI * 0.95, Math.PI * 1.75); c.stroke();
    c.restore();
  }

  // 压入动态窗
  // ---------------- 角色/物件静态绘制 ----------------
  function drawTank(c, x, y, r, color) {
    c.save();
    ellipse(c, x + 4, y + r * 0.85, r * 0.85, r * 0.28, 'rgba(0,0,0,.35)');
    ellipse(c, x, y, r, r * 0.82, '#26313d', '#0d131a', 2);
    ellipse(c, x, y - r * 0.2, r * 0.98, r * 0.72, color || '#334253', 'rgba(170,195,210,.18)', 1.2);
    ellipse(c, x - r * 0.18, y - r * 0.36, r * 0.42, r * 0.26, 'rgba(200,220,230,.08)');
    line(c, x - r * 0.7, y + r * 0.4, x - r * 0.86, y + r * 0.85, '#11181f', 3);
    line(c, x + r * 0.7, y + r * 0.4, x + r * 0.86, y + r * 0.85, '#11181f', 3);
    c.restore();
  }

  function drawAC(c, x, y, s, seed) {
    fillRR(c, x + 3, y + 4, s, s * 0.72, 3, 'rgba(0,0,0,.32)');
    fillRR(c, x, y, s, s * 0.72, 3, '#364350', '#111820', 1.5);
    c.save(); c.strokeStyle = 'rgba(8,13,18,.7)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x + s * 0.4, y + s * 0.36, s * 0.24, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(x + s * 0.2, y + s * 0.2); c.lineTo(x + s * 0.6, y + s * 0.52); c.stroke();
    c.beginPath(); c.moveTo(x + s * 0.6, y + s * 0.2); c.lineTo(x + s * 0.2, y + s * 0.52); c.stroke();
    for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + s * 0.74, y + s * 0.16 + i * s * 0.11); c.lineTo(x + s * 0.94, y + s * 0.16 + i * s * 0.11); c.stroke(); }
    c.restore();
  }

  const WIN_COLORS = ['#f1c17b', '#f4d09a', '#e7a66f', '#a9d9c9', '#e2c58d'];

  function drawApartment(c, o) {
    const x = o.x, y = o.y, w = o.w, h = o.h, seed = o.seed || 1;
    const primary = !!o.primary;
    const fh = primary ? 64 : 52, roofH = h - fh;
    const accent = o.accent || '#d8b174';
    const rnd = rng(seed * 983 + 17);
    c.save();
    fillRR(c, x + 8, y + 10, w, h, 6, 'rgba(0,0,0,.42)');
    // 屋顶
    const rg = c.createLinearGradient(x, y, x + w * 0.25, y + roofH);
    rg.addColorStop(0, o.roofA || '#222e3d'); rg.addColorStop(0.55, o.roofB || '#151e2b'); rg.addColorStop(1, '#0f1621');
    fillRR(c, x, y, w, roofH + 8, 5, rg, '#080d14', 2.2);
    strokeRR(c, x + 11, y + 11, w - 22, roofH - 20, 3, 'rgba(185,208,220,.08)', 1.2);
    c.save(); rr(c, x + 11, y + 11, w - 22, roofH - 20, 3); c.clip();
    for (let i = 1; i < 4; i++) {
      c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + 11, y + 11 + (roofH - 20) * i / 4, w - 22, 1.5);
    }
    c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(x + 11, y + 11, (w - 22) * 0.44, roofH - 20);
    c.restore();
    // 屋顶设施
    drawTank(c, x + w * (primary ? 0.19 : 0.24), y + roofH * 0.32, primary ? 42 : 32, '#2e3d4e');
    const acCount = w > 380 ? 3 : 2;
    for (let i = 0; i < acCount; i++) {
      const ax = x + w * (0.46 + i * 0.155) + (rnd() - 0.5) * 18;
      const ay = y + roofH * (0.17 + rnd() * 0.34);
      drawAC(c, ax, ay, 28 + rnd() * 6, i);
    }
    // 管道与小天线
    c.strokeStyle = 'rgba(150,170,185,.14)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 26, y + roofH * 0.62); c.lineTo(x + w * 0.36, y + roofH * 0.62); c.lineTo(x + w * 0.42, y + roofH * 0.48); c.stroke();
    // 屋顶招牌
    const label = o.label || '';
    const lw = primary ? 130 : Math.max(86, label.length * 23 + 30);
    fillRR(c, x + w / 2 - lw / 2, y + roofH - 47, lw, primary ? 36 : 30, 3, 'rgba(8,13,20,.94)', rgba(accent, primary ? 0.66 : 0.38), 1.5);
    txt(c, label, x + w / 2, y + roofH - (primary ? 28 : 31), { size: primary ? 25 : 20, weight: 600, color: primary ? '#f0d5a4' : '#d7c4a1', font: SERIF, spacing: 2 });
    if (primary) glow(c, x + w / 2, y + roofH - 29, 84, accent, 0.10);

    // 南立面
    const wallG = c.createLinearGradient(x, y + roofH, x, y + h);
    wallG.addColorStop(0, primary ? '#343440' : '#2c303b'); wallG.addColorStop(1, primary ? '#1d202b' : '#181c26');
    c.fillStyle = wallG; c.fillRect(x + 3, y + roofH, w - 6, fh - 2);
    c.fillStyle = rgba(accent, primary ? 0.45 : 0.25); c.fillRect(x + 3, y + roofH, w - 6, 2);
    c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(x + 3, y + h - 6, w - 6, 5);
    // 立面砖缝
    c.save(); c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 1;
    for (let yy = y + roofH + 10; yy < y + h - 4; yy += 12) { c.beginPath(); c.moveTo(x + 4, yy); c.lineTo(x + w - 4, yy); c.stroke(); }
    c.restore();

    const entranceX = o.entranceX || x + w / 2;
    // 窗户
    const wy = y + roofH + (primary ? 16 : 13), wh = primary ? 22 : 20, ww = 25;
    const n = Math.floor((w - 36) / 46);
    const startX = x + (w - (n * 46 - 21)) / 2;
    for (let i = 0; i < n; i++) {
      const wx = startX + i * 46;
      if (Math.abs(wx + ww / 2 - entranceX) < 40) continue;
      const lit = rnd() < (primary ? 0.55 : 0.32);
      const color = WIN_COLORS[Math.floor(rnd() * WIN_COLORS.length)];
      c.fillStyle = '#080f18'; c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      c.fillStyle = lit ? '#3c3129' : '#0c1520'; c.fillRect(wx, wy, ww, wh);
      c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
      c.fillStyle = 'rgba(210,228,235,.10)'; c.fillRect(wx - 3, wy + wh + 2, ww + 6, 2);
    }
    // 单元门
    const dx = entranceX;
    c.fillStyle = '#080c12'; c.fillRect(dx - 24, y + h - 42, 48, 42);
    c.fillStyle = primary ? '#c39a5e' : '#4d5966'; c.fillRect(dx - 20, y + h - 38, 40, 38);
    c.fillStyle = primary ? '#e9c889' : '#25313d'; c.fillRect(dx - 15, y + h - 33, 30, 24);
    c.fillStyle = primary ? 'rgba(60,42,22,.85)' : 'rgba(8,13,20,.7)'; c.fillRect(dx - 1.5, y + h - 33, 3, 24);
    c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(dx - 28, y + h, 56, 4);
    if (primary) {
      // 两侧小灯笼
      [dx - 58, dx + 58].forEach(lx => {
        const ly = y + h - 42;
        line(c, lx, y + h - 58, lx, ly - 9, '#2a1c14', 2);
        ellipse(c, lx, ly, 8, 10, '#b63d38', '#f2b86a', 1.3);
        fillRR(c, lx - 5, ly - 12, 10, 3, 1, '#d9a45d');
        line(c, lx, ly + 9, lx, ly + 19, '#c6904f', 2);
      });
    }
    c.restore();
  }

  function drawShop(c, o) {
    const { x, y, w, h, name, sub, entranceX, color, color2, kind } = o;
    const fh = 114, roofH = h - fh, seed = o.seed || 1;
    const rnd = rng(seed * 551 + 9);
    c.save();
    fillRR(c, x + 8, y + 10, w, h, 5, 'rgba(0,0,0,.42)');
    // 屋顶
    const rg = c.createLinearGradient(x, y, x + w * 0.2, y + roofH);
    rg.addColorStop(0, '#26313d'); rg.addColorStop(1, '#111821');
    fillRR(c, x, y, w, roofH + 8, 5, rg, '#070c12', 2);
    c.save(); rr(c, x + 9, y + 9, w - 18, roofH - 16, 2); c.clip();
    for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 9, y + 9 + (roofH - 16) * i / 4, w - 18, 2); }
    c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(x + 9, y + 9, (w - 18) * 0.5, roofH - 16);
    c.restore();
    drawTank(c, x + w * 0.24, y + roofH * 0.32, 28, '#2c3947');
    for (let i = 0; i < 2; i++) drawAC(c, x + w * (0.55 + i * 0.2), y + roofH * (0.2 + rnd() * 0.3), 28, i + seed);

    // 立面
    c.fillStyle = '#161d27'; c.fillRect(x + 3, y + roofH, w - 6, fh - 2);
    c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(x + 3, y + h - 5, w - 6, 4);
    // 灯牌
    const sg = c.createLinearGradient(x, y + roofH, x, y + roofH + 44);
    sg.addColorStop(0, '#0b1219'); sg.addColorStop(1, '#141b23');
    fillRR(c, x + 10, y + roofH + 7, w - 20, 40, 3, sg, rgba(color, 0.62), 1.6);
    c.save(); c.shadowColor = rgba(color, 0.7); c.shadowBlur = 13;
    txt(c, name, x + w / 2, y + roofH + 24, { size: 27, weight: 600, color, font: SERIF, spacing: 2.5 });
    c.restore();
    txt(c, sub || '', x + w / 2, y + roofH + 42, { size: 9.5, color: rgba(color2 || color, 0.8), spacing: 2 });
    line(c, x + 20, y + roofH + 48, x + w - 20, y + roofH + 48, rgba(color, 0.35), 1.2);
    // 雨棚
    for (let i = 0; i < Math.ceil((w - 16) / 26); i++) {
      c.fillStyle = i % 2 === 0 ? rgba(color, 0.52) : 'rgba(208,198,180,.5)';
      const ax = x + 8 + i * 26, aw = Math.min(26, x + w - 8 - ax);
      c.fillRect(ax, y + roofH + 52, aw, 10);
      c.beginPath(); c.arc(ax + aw / 2, y + roofH + 62, aw / 2, 0, Math.PI); c.fill();
    }
    // 橱窗与门
    const doorL = entranceX - 29, doorR = entranceX + 29;
    const wy1 = y + roofH + 68, wh = Math.max(18, Math.min(76, (y + h) - wy1 - 7));
    function showcase(wx, ww) {
      if (ww < 24) return;
      fillRR(c, wx - 3, wy1 - 3, ww + 6, wh + 6, 2, '#0a0f15', 'rgba(0,0,0,.6)', 1.5);
      const wg = c.createLinearGradient(wx, wy1, wx, wy1 + wh);
      wg.addColorStop(0, rgba(color, 0.20)); wg.addColorStop(1, rgba(color, 0.07));
      c.fillStyle = wg; c.fillRect(wx, wy1, ww, wh);
      // 货架剪影
      c.fillStyle = 'rgba(9,14,20,.5)'; c.fillRect(wx + 3, wy1 + wh * 0.46, ww - 6, 3);
      for (let i = 0; i < Math.floor(ww / 15); i++) {
        const ix = wx + 7 + i * 15, ih = 9 + (i * 7 + seed) % 13;
        c.fillStyle = rgba(i % 3 === 0 ? color2 || color : color, 0.5);
        c.fillRect(ix, wy1 + wh * 0.46 + 3 - ih, 8, ih);
        c.fillStyle = rgba(color, 0.40);
        c.fillRect(ix, wy1 + wh - 5 - ih, 8, ih);
      }
      // 玻璃反光
      c.strokeStyle = 'rgba(210,235,240,.13)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(wx + ww * 0.15, wy1 + 4); c.lineTo(wx + ww * 0.38, wy1 + wh - 4); c.stroke();
      c.beginPath(); c.moveTo(wx + ww * 0.26, wy1 + 4); c.lineTo(wx + ww * 0.49, wy1 + wh - 4); c.stroke();
    }
    showcase(x + 22, doorL - 22 - 9);
    showcase(doorR + 9, w - 22 - (doorR - x) - 9);
    // 门
    fillRR(c, doorL - 3, y + roofH + 58, 64, h - roofH - 61, 2, '#070b10', rgba(color, 0.35), 1.3);
    const dg = c.createLinearGradient(entranceX, y + roofH + 60, entranceX, y + h);
    dg.addColorStop(0, rgba(color, 0.58)); dg.addColorStop(1, rgba(color, 0.2));
    c.fillStyle = dg; c.fillRect(doorL + 2, y + roofH + 63, 54, h - roofH - 70);
    c.fillStyle = 'rgba(7,12,18,.8)'; c.fillRect(entranceX - 1.2, y + roofH + 63, 2.4, h - roofH - 70);
    c.fillStyle = '#d9bb83'; c.fillRect(entranceX - 8, y + roofH + 96, 2.5, 10); c.fillRect(entranceX + 6, y + roofH + 96, 2.5, 10);
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(doorL - 8, y + h, 74, 4);
    if (kind === 'clinic') {
      // 绿十字
      c.fillStyle = '#7ed3bb'; c.fillRect(x + 20, y + roofH + 19, 5, 16); c.fillRect(x + 14.5, y + roofH + 24.5, 16, 5);
    } else if (kind === 'pet') {
      ellipse(c, x + 25, y + roofH + 27, 6, 7, rgba(color, 0.85));
      ellipse(c, x + 20, y + roofH + 20, 3, 4, rgba(color, 0.85)); ellipse(c, x + 30, y + roofH + 20, 3, 4, rgba(color, 0.85));
    } else if (kind === 'video') {
      c.fillStyle = rgba(color, 0.8); c.fillRect(x + 18, y + roofH + 20, 15, 11); c.fillStyle = '#0b1219'; c.fillRect(x + 20, y + roofH + 22, 11, 7);
    }
    c.restore();
  }

  // ---------------- 树木 / 路灯 / 长椅 ----------------
  function drawTree(c, x, y, s, variant, seed) {
    c.save(); c.translate(x, y); c.scale(s, s);
    ellipse(c, 5, 3, 26, 10, 'rgba(0,0,0,.36)');
    // 树干
    const tg = c.createLinearGradient(-8, 0, 10, 0); tg.addColorStop(0, '#2e231f'); tg.addColorStop(1, '#171211');
    c.fillStyle = tg; c.beginPath(); c.moveTo(-8, 0); c.quadraticCurveTo(-5, -24, -7, -46); c.lineTo(7, -46); c.quadraticCurveTo(5, -24, 10, 0); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(-1, -4); c.lineTo(1, -22); c.moveTo(3, -10); c.lineTo(4, -34); c.stroke();
    // 枝桠
    c.strokeStyle = '#1c2523'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -36); c.lineTo(-24, -56); c.moveTo(2, -40); c.lineTo(25, -62); c.stroke();
    // 树冠
    const palettes = variant === 1
      ? ['#102223', '#17302d', '#1d3b33', '#234238']
      : ['#0f2224', '#15312f', '#1a3a36', '#22463d'];
    const blobs = [[-28, -56, 27], [18, -66, 31], [-2, -86, 34], [-38, -78, 21], [34, -46, 23], [4, -56, 30], [38, -82, 19], [-16, -100, 19]];
    blobs.forEach((b, i) => {
      ellipse(c, b[0], b[1], b[2], b[2] * 0.86, palettes[i % palettes.length]);
    });
    // 高光
    blobs.slice(0, 5).forEach((b, i) => {
      ellipse(c, b[0] - b[2] * 0.25, b[1] - b[2] * 0.28, b[2] * 0.5, b[2] * 0.34, 'rgba(80,135,110,.08)');
    });
    // 细枝与挂着的小纸条
    c.strokeStyle = 'rgba(12,18,18,.6)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-30, -54); c.lineTo(-42, -42); c.moveTo(25, -60); c.lineTo(40, -70); c.stroke();
    if (seed % 3 === 0) {
      c.fillStyle = '#9d3f3b'; c.fillRect(31, -44, 5, 13); c.fillStyle = 'rgba(245,215,160,.55)'; c.fillRect(32, -41, 3, 1); c.fillRect(32, -37, 3, 1);
    }
    c.restore();
  }

  function drawLampStatic(c, x, y, color) {
    c.save();
    ellipse(c, x + 2, y + 2, 13, 5, 'rgba(0,0,0,.4)');
    fillRR(c, x - 7, y - 8, 14, 10, 2, '#1a222c', '#080c12', 1.5);
    c.strokeStyle = '#26313c'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y - 50); c.quadraticCurveTo(x, y - 62, x + 15, y - 62); c.stroke();
    c.strokeStyle = 'rgba(195,215,225,.15)'; c.lineWidth = 1.3;
    c.beginPath(); c.moveTo(x - 1, y - 10); c.lineTo(x - 1, y - 50); c.stroke();
    fillRR(c, x + 8, y - 68, 22, 8, 4, '#21303b', '#090e14', 1.3);
    ellipse(c, x + 19, y - 59, 7, 4, color, 'rgba(255,255,255,.25)', 1);
    c.restore();
  }

  function drawBench(c, x, y, w, h) {
    c.save();
    fillRR(c, x + 3, y + 5, w, h, 3, 'rgba(0,0,0,.32)');
    fillRR(c, x, y, w, h, 3, '#3a2b24', '#120c0a', 1.5);
    c.fillStyle = '#5d4333'; for (let i = 0; i < 3; i++) c.fillRect(x + 5, y + 4 + i * 6, w - 10, 3);
    c.fillStyle = '#202a32'; c.fillRect(x + 8, y - 3, 5, h + 6); c.fillRect(x + w - 13, y - 3, 5, h + 6);
    c.restore();
  }

  // ---------------- 构建与导出 ----------------
  let built = false;
  function registerInterior(id, fn) { interiorDrawers[id] = fn; }
  function buildAll() {
    if (built) return;
    built = true;
    Object.keys(interiorDrawers).forEach(id => {
      const m = D.MAPS[id];
      if (!m) return;
      const cv = mk(m.w, m.h);
      interiorDrawers[id](cv.getContext('2d'));
      caches[id] = cv;
    });
  }

  window.GameRenderCore = {
    W, H, TAU, SERIF, SANS, caches,
    mk, hash, rng, clamp, rr, fillRR, strokeRR, rgba, mix, txt, line, ellipse, glow, drawPuddle,
    drawTank, drawAC, drawApartment, drawShop, drawTree, drawLampStatic, drawBench,
    registerInterior, buildAll,
    isBuilt: () => built
  };
})();
