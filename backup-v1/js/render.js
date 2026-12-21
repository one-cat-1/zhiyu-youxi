/* ============================================================
   完美人生：里世界 — 渲染核心（工具、静态大世界缓存）
   ============================================================ */
(function () {
  'use strict';
  const D = window.GameData;
  const W = D.W, H = D.H, WW = D.WORLD_W, WH = D.WORLD_H, TAU = Math.PI * 2;
  const caches = {};
  const dynWin = { overworld: [], store: [], clinic: [], pet: [], schoolroom: [], factoryIn: [] };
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
  function drawPath(c, pts, width, fill, edge) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.strokeStyle = edge || 'rgba(5,9,13,.65)'; c.lineWidth = width + 6; c.stroke();
    c.strokeStyle = fill; c.lineWidth = width; c.stroke();
    c.restore();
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
  function pushWin(mapId, w) { dynWin[mapId].push(w); }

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
      if (lit) pushWin('overworld', { x: wx, y: wy, w: ww, h: wh, type: 'win', color, lit: true, phase: hash(seed, i * 4.7) * TAU, primary: primary && i % 3 === 0 });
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
        pushWin('overworld', { x: lx, y: ly, w: 0, h: 0, type: 'lantern', color: '#e87562', phase: hash(seed, lx) * TAU });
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
      pushWin('overworld', { x: wx, y: wy1, w: ww, h: wh, type: 'showcase', color, phase: hash(seed, wx) * TAU, kind });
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
    pushWin('overworld', { x: doorL + 2, y: y + roofH + 63, w: 54, h: h - roofH - 70, type: 'door', color, phase: hash(seed, entranceX) * TAU });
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

  function drawSchoolBuilding(c) {
    const x = 420, y = 300, w = 660, h = 400, fh = 112, roofH = h - fh;
    const rnd = rng(4041);
    c.save();
    fillRR(c, x + 9, y + 11, w, h, 5, 'rgba(0,0,0,.45)');
    const rg = c.createLinearGradient(x, y, x + w * 0.2, y + roofH);
    rg.addColorStop(0, '#233341'); rg.addColorStop(1, '#101a25');
    fillRR(c, x, y, w, roofH + 8, 5, rg, '#070c12', 2.2);
    strokeRR(c, x + 12, y + 12, w - 24, roofH - 22, 2, 'rgba(180,208,220,.08)', 1.3);
    c.save(); rr(c, x + 12, y + 12, w - 24, roofH - 22, 2); c.clip();
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + 12, y + 12 + (roofH - 22) * i / 6, w - 24, 2); }
    c.restore();
    // 中央钟楼
    fillRR(c, x + w / 2 - 54, y - 38, 108, 100, 5, '#243542', '#0a1119', 2);
    fillRR(c, x + w / 2 - 44, y - 48, 88, 20, 4, '#1a2834', '#080d14', 1.6);
    ellipse(c, x + w / 2, y + 4, 25, 25, '#0c141c', '#c8b589', 2.5);
    ellipse(c, x + w / 2, y + 4, 21, 21, null, 'rgba(220,200,160,.25)', 1);
    c.save(); c.strokeStyle = '#d7c7a2'; c.lineWidth = 2.2; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + w / 2, y + 4); c.lineTo(x + w / 2 - 7, y - 9); c.stroke();
    c.beginPath(); c.moveTo(x + w / 2, y + 4); c.lineTo(x + w / 2 + 10, y + 10); c.stroke(); c.restore();
    c.fillStyle = '#c85654'; c.beginPath(); c.arc(x + w / 2, y + 4, 2.6, 0, TAU); c.fill();
    drawTank(c, x + 150, y + roofH * 0.34, 30, '#2c3d4a');
    drawTank(c, x + w - 150, y + roofH * 0.34, 30, '#2c3d4a');
    for (let i = 0; i < 3; i++) drawAC(c, x + 240 + i * 60, y + roofH * 0.2 + (i % 2) * 28, 28, i);
    // 屋顶校名牌
    fillRR(c, x + w / 2 - 150, y + roofH - 58, 300, 40, 3, 'rgba(8,13,20,.95)', 'rgba(198,177,133,.5)', 1.6);
    txt(c, '启 明 学 校', x + w / 2, y + roofH - 37, { size: 28, weight: 600, color: '#e4d4b4', font: SERIF, spacing: 3 });
    // 立面
    const wg = c.createLinearGradient(x, y + roofH, x, y + h);
    wg.addColorStop(0, '#343a45'); wg.addColorStop(1, '#1b202a');
    c.fillStyle = wg; c.fillRect(x + 3, y + roofH, w - 6, fh - 2);
    c.fillStyle = 'rgba(215,190,140,.36)'; c.fillRect(x + 3, y + roofH, w - 6, 2.5);
    // 红色横幅
    fillRR(c, x + 22, y + roofH + 8, w - 44, 28, 1, '#6f2529', 'rgba(210,120,105,.3)', 1);
    txt(c, '应 到 四 十 一 人　·　实 到 四 十 一 人', x + w / 2, y + roofH + 23, { size: 15, weight: 600, color: '#f2dec3', spacing: 2 });
    // 门窗
    const entranceX = 760, wy = y + roofH + 46, wh = 22, ww = 25, n = 13, startX = x + 31;
    for (let i = 0; i < n; i++) {
      const wx = startX + i * 47;
      if (Math.abs(wx + ww / 2 - entranceX) < 54) continue;
      const lit = rnd() < 0.34, color = WIN_COLORS[Math.floor(rnd() * WIN_COLORS.length)];
      c.fillStyle = '#080f17'; c.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
      c.fillStyle = lit ? '#3c3129' : '#0c1520'; c.fillRect(wx, wy, ww, wh);
      c.strokeStyle = 'rgba(0,0,0,.65)'; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
      if (lit) pushWin('overworld', { x: wx, y: wy, w: ww, h: wh, type: 'win', color, lit: true, phase: hash(510, i) * TAU });
    }
    // 大门
    c.fillStyle = '#070b11'; c.fillRect(entranceX - 43, y + h - 56, 86, 56);
    c.fillStyle = '#5d5344'; c.fillRect(entranceX - 36, y + h - 50, 72, 50);
    c.fillStyle = '#e6c58d'; c.fillRect(entranceX - 29, y + h - 44, 27, 36); c.fillRect(entranceX + 2, y + h - 44, 27, 36);
    c.fillStyle = 'rgba(40,30,22,.7)'; c.fillRect(entranceX - 1.5, y + h - 44, 3, 36);
    c.fillStyle = '#a49a86'; c.fillRect(entranceX - 40, y + h - 56, 80, 6);
    [entranceX - 50, entranceX + 50].forEach(px => {
      c.fillStyle = '#2c3540'; c.fillRect(px - 8, y + roofH + 42, 16, fh - 42);
      c.fillStyle = 'rgba(190,210,220,.14)'; c.fillRect(px - 8, y + roofH + 42, 3, fh - 42);
    });
    fillRR(c, entranceX - 54, y + h, 108, 6, 1, 'rgba(0,0,0,.45)');
    pushWin('overworld', { x: entranceX - 29, y: y + h - 44, w: 58, h: 36, type: 'door', color: '#e6c58d', phase: 1.2 });
    c.restore();
  }

  function drawFactoryBuilding(c) {
    const x = 3340, y = 1920, w = 640, h = 520, fh = 114, roofH = h - fh;
    const rnd = rng(7007);
    c.save();
    fillRR(c, x + 10, y + 12, w, h, 4, 'rgba(0,0,0,.5)');
    // 锯齿屋顶
    const rg = c.createLinearGradient(x, y, x, y + roofH);
    rg.addColorStop(0, '#2a2125'); rg.addColorStop(1, '#130f12');
    fillRR(c, x, y, w, roofH + 8, 3, rg, '#060507', 2.4);
    c.save(); rr(c, x + 8, y + 8, w - 16, roofH - 16, 2); c.clip();
    const teeth = 5, tw = w / teeth;
    for (let i = 0; i < teeth; i++) {
      const sx = x + i * tw;
      c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.13)';
      c.beginPath(); c.moveTo(sx + 8, y + 8); c.lineTo(sx + tw - 8, y + roofH * 0.42); c.lineTo(sx + tw - 8, y + roofH - 8); c.lineTo(sx + 8, y + roofH - 8); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(200,160,145,.10)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(sx + 8, y + 8); c.lineTo(sx + tw - 8, y + roofH * 0.42); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.2;
      for (let k = 1; k < 6; k++) { const kx = sx + 8 + (tw - 16) * k / 6; c.beginPath(); c.moveTo(kx, y + 10 + 8 * k); c.lineTo(kx, y + roofH - 9); c.stroke(); }
    }
    c.restore();
    // 大管道
    c.strokeStyle = '#3a3034'; c.lineWidth = 16; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 70, y + roofH - 54); c.lineTo(x + 70, y + 80); c.lineTo(x + 250, y + 80); c.stroke();
    c.strokeStyle = 'rgba(210,180,165,.16)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x + 63, y + roofH - 54); c.lineTo(x + 63, y + 74); c.lineTo(x + 250, y + 74); c.stroke();
    // 车间牌
    fillRR(c, x + w / 2 - 190, y + roofH - 66, 380, 48, 3, '#0b0d11', 'rgba(190,92,86,.62)', 2);
    txt(c, '第 七 纺 织 厂', x + w / 2, y + roofH - 42, { size: 33, weight: 700, color: '#e5d3bd', font: SERIF, spacing: 4 });
    txt(c, '第七车间', x + w - 80, y + roofH + 6, { size: 13, color: 'rgba(225,190,165,.55)', spacing: 3 });
    // 立面
    const wg = c.createLinearGradient(x, y + roofH, x, y + h);
    wg.addColorStop(0, '#352629'); wg.addColorStop(1, '#1a1317');
    c.fillStyle = wg; c.fillRect(x + 3, y + roofH, w - 6, fh - 2);
    c.fillStyle = 'rgba(203,96,86,.45)'; c.fillRect(x + 3, y + roofH, w - 6, 2.5);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(x + 3, y + h - 7, w - 6, 6);
    // 立面高窗
    const cols = 9;
    for (let i = 0; i < cols; i++) {
      const wx = x + 30 + i * 64;
      if (Math.abs(wx + 15 - (x + w / 2)) < 52) continue;
      const lit = rnd() < 0.48, color = lit && rnd() < 0.35 ? '#df746a' : '#8cc1b6';
      c.fillStyle = '#09090c'; c.fillRect(wx - 3, y + roofH + 32, 36, 44);
      c.fillStyle = lit ? '#341c1d' : '#0e1116'; c.fillRect(wx, y + roofH + 35, 30, 38);
      c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(wx + 15, y + roofH + 35); c.lineTo(wx + 15, y + roofH + 73); c.stroke();
      if (rnd() < 0.5) { c.beginPath(); c.moveTo(wx, y + roofH + 54); c.lineTo(wx + 30, y + roofH + 54); c.stroke(); }
      if (lit) pushWin('overworld', { x: wx, y: y + roofH + 35, w: 30, h: 38, type: 'win', color, lit: true, phase: hash(733, i) * TAU, factory: true });
    }
    // 卷帘门
    const dx = x + w / 2;
    c.fillStyle = '#08080a'; c.fillRect(dx - 50, y + h - 62, 100, 62);
    const dg = c.createLinearGradient(dx, y + h - 58, dx, y + h);
    dg.addColorStop(0, '#592326'); dg.addColorStop(1, '#2a1215');
    c.fillStyle = dg; c.fillRect(dx - 44, y + h - 57, 88, 57);
    c.strokeStyle = 'rgba(0,0,0,.36)'; c.lineWidth = 2;
    for (let yy = y + h - 51; yy < y + h; yy += 7) { c.beginPath(); c.moveTo(dx - 44, yy); c.lineTo(dx + 44, yy); c.stroke(); }
    c.fillStyle = 'rgba(230,190,160,.22)'; c.fillRect(dx - 44, y + h - 57, 88, 2);
    // 警示斜纹
    c.save(); c.beginPath(); c.rect(dx - 64, y + h - 9, 128, 7); c.clip();
    for (let i = -2; i < 18; i++) { c.fillStyle = i % 2 === 0 ? '#a48145' : '#191515'; c.beginPath(); c.moveTo(dx - 64 + i * 12, y + h); c.lineTo(dx - 64 + i * 12 + 8, y + h); c.lineTo(dx - 64 + i * 12 + 15, y + h - 9); c.lineTo(dx - 64 + i * 12 + 7, y + h - 9); c.closePath(); c.fill(); }
    c.restore();
    // 两侧竖管
    [x + 22, x + w - 22].forEach(px => { c.fillStyle = '#42353a'; c.fillRect(px - 5, y + roofH + 6, 10, fh - 12); c.fillStyle = 'rgba(220,180,160,.12)'; c.fillRect(px - 5, y + roofH + 6, 3, fh - 12); });
    c.restore();
  }

  // ---------------- 树木 / 路灯 / 电话亭 / 围栏 ----------------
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

  function drawPhoneStatic(c, x, y, accent) {
    accent = accent || '#c54c48';
    const bx = x - 21, by = y - 68, bw = 42, bh = 60;
    c.save();
    ellipse(c, x + 3, y - 5, 28, 9, 'rgba(0,0,0,.45)');
    fillRR(c, bx, by, bw, bh, 3, accent, '#240b0d', 2);
    fillRR(c, bx + 4, by + 8, bw - 8, bh - 11, 2, '#121b22', accent, 1);
    // 玻璃格
    const gg = c.createLinearGradient(bx, by + 10, bx, by + bh);
    gg.addColorStop(0, 'rgba(244,205,140,.62)'); gg.addColorStop(1, 'rgba(230,160,95,.2)');
    c.fillStyle = gg; c.fillRect(bx + 7, by + 11, bw - 14, bh - 19);
    c.fillStyle = 'rgba(8,13,19,.45)'; c.fillRect(bx + 7, by + 30, bw - 14, 5); c.fillRect(x - 1, by + 11, 2, bh - 19);
    fillRR(c, bx - 3, by - 5, bw + 6, 10, 2, '#792e2d', '#1d0b0c', 1.4);
    fillRR(c, x - 12, by - 2, 24, 6, 1, '#e9d4b0');
    txt(c, '电话', x, by + 1.5, { size: 6.5, color: '#3a2018', weight: 700 });
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(bx + 5, by + bh - 5, bw - 10, 5);
    c.restore();
  }

  function drawFence(c, x, y, w, h, style) {
    c.save();
    if (style === 'mesh') {
      c.fillStyle = 'rgba(16,18,22,.42)'; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(135,150,160,.36)'; c.lineWidth = 1;
      c.beginPath();
      if (w > h) { for (let xx = x - h; xx < x + w; xx += 14) { c.moveTo(xx, y + h); c.lineTo(xx + h, y); } for (let xx = x; xx < x + w + h; xx += 14) { c.moveTo(xx, y); c.lineTo(xx - h, y + h); } }
      else { for (let yy = y - w; yy < y + h; yy += 14) { c.moveTo(x, yy); c.lineTo(x + w, yy + w); } for (let yy = y; yy < y + h + w; yy += 14) { c.moveTo(x, yy); c.lineTo(x + w, yy - w); } }
      c.stroke();
      c.fillStyle = '#3f4a55'; if (w > h) { for (let xx = x; xx <= x + w; xx += 52) c.fillRect(xx - 3, y - 4, 6, h + 8); } else { for (let yy = y; yy <= y + h; yy += 52) c.fillRect(x - 4, yy - 3, w + 8, 6); }
    } else {
      c.fillStyle = 'rgba(8,12,16,.5)'; c.fillRect(x, y, w, h);
      c.fillStyle = '#28343f';
      if (w > h) { for (let xx = x + 4; xx < x + w; xx += 13) c.fillRect(xx, y + 2, 2.5, h - 4); c.fillRect(x, y + 2, w, 3); c.fillRect(x, y + h - 5, w, 3); }
      else { for (let yy = y + 4; yy < y + h; yy += 13) c.fillRect(x + 2, yy, w - 4, 2.5); c.fillRect(x + 2, y, 3, h); c.fillRect(x + w - 5, y, 3, h); }
      c.fillStyle = '#3c4b58';
      if (w > h) { for (let xx = x; xx <= x + w; xx += 64) c.fillRect(xx - 3, y - 3, 6, h + 6); } else { for (let yy = y; yy <= y + h; yy += 64) c.fillRect(x - 3, yy - 3, w + 6, 6); }
    }
    c.restore();
  }

  function drawGatePost(c, x, y, color, lamp) {
    c.save();
    fillRR(c, x + 3, y + 4, 20, 34, 2, 'rgba(0,0,0,.4)');
    fillRR(c, x, y, 20, 34, 2, color || '#3d4955', '#0a1016', 1.5);
    fillRR(c, x - 4, y - 6, 28, 9, 2, '#4e5b67', '#0a1016', 1.2);
    ellipse(c, x + 10, y - 12, 6, 6, lamp || '#e8bc7a', '#3a2b1f', 1.4);
    c.restore();
  }

  // ---------------- 大世界地面 ----------------
  function gridLines(c, x, y, w, h, step, color) {
    c.save(); c.strokeStyle = color; c.lineWidth = 1; c.beginPath();
    for (let xx = x + step; xx < x + w; xx += step) { c.moveTo(xx, y); c.lineTo(xx, y + h); }
    for (let yy = y + step; yy < y + h; yy += step) { c.moveTo(x, yy); c.lineTo(x + w, yy); }
    c.stroke(); c.restore();
  }

  function drawZoneGrounds(c) {
    // ===== 幸福小区 =====
    fillRR(c, 140, 1780, 1240, 920, 14, '#18222b', '#33434f', 2);
    c.save(); rr(c, 141, 1781, 1238, 918, 13); c.clip();
    gridLines(c, 140, 1780, 1240, 920, 66, 'rgba(190,215,225,.035)');
    // 花园绿化带
    [[160, 1830, 1220, 170], [160, 2598, 380, 86], [932, 2620, 430, 64]].forEach(g => fillRR(c, g[0], g[1], g[2], g[3], 16, 'rgba(18,38,34,.75)'));
    // 游乐场沙地
    fillRR(c, 482, 2224, 468, 356, 28, '#2c2928', '#443c35', 2.2);
    for (let i = 0; i < 130; i++) { const rx = 490 + hash(i, 4) * 450, ry = 2232 + hash(i, 9) * 336; c.fillStyle = i % 2 ? 'rgba(195,175,140,.08)' : 'rgba(0,0,0,.12)'; c.fillRect(rx, ry, 2 + hash(i, 2) * 3, 1.5); }
    // 地面污渍
    [[980, 2440, 46, 16], [350, 2470, 60, 18], [1250, 2600, 52, 15], [690, 2660, 38, 12]].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], '#56707b'));
    c.restore();

    // ===== 晚灯街 =====
    fillRR(c, 1720, 1760, 1100, 920, 12, '#1b222c', '#374351', 2);
    c.save(); rr(c, 1721, 1761, 1098, 918, 11); c.clip();
    gridLines(c, 1720, 1760, 1100, 920, 54, 'rgba(215,225,235,.045)');
    c.fillStyle = 'rgba(4,7,11,.38)'; c.fillRect(2572, 1770, 238, 900);
    // 水洼倒影
    [[1850, 2210, 64, 16, '#e2a25a'], [2260, 2410, 56, 15, '#e790a9'], [2450, 2190, 38, 11, '#7bc7b3'], [2630, 2370, 46, 13, '#6e93bf'], [2720, 2110, 36, 10, '#e2a25a']].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], p[4]));
    c.restore();

    // ===== 启明学校 =====
    c.fillStyle = '#19262b'; c.fillRect(154, 174, 1212, 1052);
    c.save(); c.beginPath(); c.rect(154, 174, 1212, 1052); c.clip();
    gridLines(c, 140, 160, 1240, 1080, 74, 'rgba(180,215,210,.028)');
    for (let i = 0; i < 260; i++) { const gx = 160 + hash(i, 31) * 1190, gy = 190 + hash(i, 37) * 1020; c.strokeStyle = 'rgba(90,130,115,.16)'; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 2, gy - 5); c.moveTo(gx + 3, gy); c.lineTo(gx + 5, gy - 4); c.stroke(); }
    // 跑道与球场
    ellipse(c, 760, 970, 430, 188, '#3d282c', 'rgba(190,130,120,.22)', 2);
    ellipse(c, 760, 970, 345, 134, '#172d2b', 'rgba(180,210,180,.2)', 1.5);
    c.save(); c.strokeStyle = 'rgba(225,205,190,.13)'; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(760, 970, 390, 162, 0, 0, TAU); c.stroke();
    c.strokeRect(560, 860, 400, 220); c.beginPath(); c.moveTo(760, 860); c.lineTo(760, 1080); c.stroke();
    c.beginPath(); c.ellipse(760, 970, 45, 45, 0, 0, TAU); c.stroke(); c.restore();
    drawPuddle(c, 360, 1120, 44, 13, '#5b7e83'); drawPuddle(c, 1120, 1010, 36, 11, '#5b7e83');
    c.restore();

    // ===== 童梦游乐园 =====
    c.fillStyle = '#112122'; c.fillRect(1776, 176, 1048, 1048);
    c.save(); c.beginPath(); c.rect(1776, 176, 1048, 1048); c.clip();
    for (let i = 0; i < 320; i++) { const gx = 1784 + hash(i, 51) * 1020, gy = 186 + hash(i, 57) * 1020; c.strokeStyle = 'rgba(86,134,110,.17)'; c.lineWidth = 1; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + 2, gy - 6); c.moveTo(gx + 4, gy); c.lineTo(gx + 7, gy - 4); c.stroke(); }
    // 旋转木马广场
    ellipse(c, 2300, 648, 282, 166, '#272c35', 'rgba(180,195,205,.15)', 2);
    ellipse(c, 2300, 648, 254, 148, null, 'rgba(214,181,128,.16)', 1.2);
    // 装饰花纹
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; const px = 2300 + Math.cos(a) * 266, py = 648 + Math.sin(a) * 157; ellipse(c, px, py, 3, 2, 'rgba(214,181,128,.28)'); }
    drawPuddle(c, 2140, 1140, 50, 14, '#758091'); drawPuddle(c, 2640, 860, 38, 12, '#5c7689');
    c.restore();

    // ===== 第七纺织厂 =====
    fillRR(c, 3194, 1774, 892, 952, 4, '#1a1518');
    c.save(); rr(c, 3194, 1774, 892, 952, 4); c.clip();
    c.fillStyle = '#241d20'; c.fillRect(3220, 1790, 850, 900);
    c.strokeStyle = 'rgba(170,150,150,.06)'; c.lineWidth = 1;
    for (let xx = 3220; xx < 4080; xx += 90) { c.beginPath(); c.moveTo(xx, 1790); c.lineTo(xx, 2690); c.stroke(); }
    for (let yy = 1790; yy < 2690; yy += 90) { c.beginPath(); c.moveTo(3220, yy); c.lineTo(4070, yy); c.stroke(); }
    // 裂缝
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2;
    [[[3350, 2550], [3400, 2570], [3430, 2610], [3480, 2620]], [[3780, 2580], [3810, 2600], [3860, 2595], [3900, 2630]], [[3270, 2050], [3320, 2070], [3350, 2120]]].forEach(pts => { c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.stroke(); });
    // 血迹/锈迹
    [[3590, 2530, 70, 22, '#6b2225'], [3730, 2590, 46, 16, '#5d1f22'], [3380, 2020, 60, 18, '#5a2224'], [4010, 2480, 44, 14, '#572023']].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], p[4]));
    drawPuddle(c, 3460, 2540, 56, 15, '#3e5a63');
    // 警示斜纹带
    c.save(); c.translate(3440, 2452); c.fillStyle = 'rgba(170,132,66,.32)';
    for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(i * 14, 0); c.lineTo(i * 14 + 7, 0); c.lineTo(i * 14 + 16, 10); c.lineTo(i * 14 + 9, 10); c.closePath(); c.fill(); }
    c.restore();
    c.restore();
  }

  function drawRoads(c) {
    const HROAD = { x: 0, y: 1290, w: WW, h: 230 };
    const V1 = { x: 1460, y: 0, w: 230, h: WH };
    const V2 = { x: 2840, y: 0, w: 220, h: WH };
    // 横向
    c.fillStyle = '#29343f'; c.fillRect(HROAD.x, HROAD.y, HROAD.w, 28); c.fillRect(HROAD.x, HROAD.y + HROAD.h - 28, HROAD.w, 28);
    c.fillStyle = '#0f141c'; c.fillRect(HROAD.x, HROAD.y + 28, HROAD.w, HROAD.h - 56);
    c.fillStyle = 'rgba(170,190,200,.2)'; c.fillRect(0, HROAD.y + 26, WW, 2); c.fillRect(0, HROAD.y + HROAD.h - 28, WW, 2);
    // 竖向
    [V1, V2].forEach(V => {
      c.fillStyle = '#29343f'; c.fillRect(V.x, 0, 28, WH); c.fillRect(V.x + V.w - 28, 0, 28, WH);
      c.fillStyle = '#0f141c'; c.fillRect(V.x + 28, 0, V.w - 56, WH);
      c.fillStyle = 'rgba(170,190,200,.2)'; c.fillRect(V.x + 26, 0, 2, WH); c.fillRect(V.x + V.w - 28, 0, 2, WH);
    });
    // 人行道砖缝
    c.save(); c.strokeStyle = 'rgba(190,210,220,.06)'; c.lineWidth = 1;
    for (let xx = 0; xx < WW; xx += 44) { c.beginPath(); c.moveTo(xx, 1290); c.lineTo(xx, 1318); c.moveTo(xx, 1492); c.lineTo(xx, 1520); c.stroke(); }
    for (let yy = 0; yy < WH; yy += 44) { [V1, V2].forEach(V => { c.beginPath(); c.moveTo(V.x, yy); c.lineTo(V.x + 28, yy); c.moveTo(V.x + V.w - 28, yy); c.lineTo(V.x + V.w, yy); c.stroke(); }); }
    c.restore();
    // 车道线
    c.save();
    for (let xx = 8; xx < WW; xx += 68) {
      if ((xx > 1425 && xx < 1720) || (xx > 2810 && xx < 3090)) continue;
      c.fillStyle = 'rgba(206,187,131,.32)'; c.fillRect(xx, HROAD.y + HROAD.h / 2 - 2, 34, 4);
    }
    [V1, V2].forEach(V => {
      for (let yy = 8; yy < WH; yy += 68) {
        if (yy > 1250 && yy < 1560) continue;
        c.fillStyle = 'rgba(206,187,131,.28)'; c.fillRect(V.x + V.w / 2 - 2, yy, 4, 34);
      }
    });
    c.restore();
    // 斑马线
    function zebraH(y, x1, x2) { for (let xx = x1; xx < x2; xx += 13) { c.fillStyle = 'rgba(215,222,215,.18)'; c.fillRect(xx, y, 7, 38); } }
    function zebraV(x, y1, y2) { for (let yy = y1; yy < y2; yy += 13) { c.fillStyle = 'rgba(215,222,215,.18)'; c.fillRect(x, yy, 40, 7); } }
    [[V1.x, V1.x + V1.w], [V2.x, V2.x + V2.w]].forEach(([a, b]) => {
      zebraH(HROAD.y + 30, a - 62, a - 6); zebraH(HROAD.y + 30, b + 6, b + 62);
      zebraV(HROAD.y - 58, a + 30, b - 30); zebraV(HROAD.y + HROAD.h + 14, a + 30, b - 30);
    });
    // 路面水洼
    [[880, 1372, 58, 15], [1240, 1442, 36, 10], [1860, 1426, 66, 18], [2610, 1368, 44, 12], [3290, 1422, 58, 15], [3830, 1360, 40, 11],
    [1528, 520, 20, 48], [1636, 1720, 18, 54], [1522, 2340, 22, 56], [2910, 700, 18, 46], [2970, 1870, 20, 52], [2926, 2620, 18, 44]].forEach(p => drawPuddle(c, p[0], p[1], p[2], p[3], '#55768a'));
  }

  function drawAllPaths(c) {
    // 幸福小区
    drawPath(c, [[800, 1546], [800, 1805], [860, 2178]], 46, '#24313e', '#0c141c');
    drawPath(c, [[800, 1860], [800, 2235], [674, 2355], [600, 2408]], 36, '#222e3a', '#0c141c');
    drawPath(c, [[860, 2212], [972, 2252], [1100, 2288]], 30, '#222e3a', '#0c141c');
    drawPath(c, [[800, 1850], [800, 1775]], 46, '#24313e', '#0c141c');
    // 晚灯街
    drawPath(c, [[1950, 1538], [1950, 1810]], 70, '#232c37', '#0d141c');
    drawPath(c, [[2350, 1538], [2350, 1810]], 70, '#232c37', '#0d141c');
    drawPath(c, [[1950, 2138], [1950, 2280]], 48, '#26303b', '#0d141c');
    drawPath(c, [[2350, 2138], [2350, 2280]], 48, '#26303b', '#0d141c');
    // 启明学校
    drawPath(c, [[780, 1280], [780, 1224]], 66, '#33454c', '#142026');
    drawPath(c, [[781, 1240], [781, 1100], [760, 736]], 62, '#2d3e43', '#132126');
    drawPath(c, [[781, 1080], [1080, 1040], [1190, 1120]], 30, '#293b3f', '#132126');
    // 童梦游乐园
    drawPath(c, [[2290, 1280], [2290, 1224]], 68, '#2b3038', '#12161c');
    drawPath(c, [[2290, 1250], [2290, 960], [2300, 790]], 56, '#2b3038', '#12161c');
    drawPath(c, [[2290, 1000], [2150, 910], [2070, 858]], 38, '#2a2f37', '#12161c');
    drawPath(c, [[2290, 960], [2450, 900], [2540, 800], [2550, 700]], 38, '#2a2f37', '#12161c');
    // 第七纺织厂
    c.fillStyle = '#2a3038'; c.fillRect(3040, 2194, 150, 34); c.fillRect(3040, 2364, 150, 34);
    c.fillStyle = '#10151c'; c.fillRect(3040, 2228, 158, 136);
    c.fillStyle = 'rgba(190,170,100,.3)'; for (let i = 0; i < 5; i++) c.fillRect(3060 + i * 22, 2290, 12, 4);
    drawPath(c, [[3186, 2290], [3380, 2290], [3600, 2455]], 54, '#2d282c', '#100d10');
  }

  // ---------------- 大世界静态物件 ----------------
  function drawMailWallStatic(c) {
    fillRR(c, 505, 2150, 246, 40, 2, '#18222c', '#3b4854', 2);
    fillRR(c, 507, 2144, 242, 8, 2, '#2c3945', '#0a1016', 1.2);
    const slots = [[510, '1'], [556, '2'], [602, '3'], [692, '5'], [738, '6']];
    slots.forEach(([sx, num]) => {
      fillRR(c, sx, 2153, 42, 33, 2, '#33424e', '#0a1117', 1.3);
      const g = c.createLinearGradient(sx, 2153, sx, 2186); g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
      c.fillStyle = g; c.fillRect(sx + 2, 2155, 38, 29);
      c.fillStyle = '#0b1219'; c.fillRect(sx + 6, 2160, 30, 4);
      txt(c, num, sx + 21, 2175, { size: 13, weight: 600, color: '#c8b28c', font: SERIF });
      ellipse(c, sx + 21, 2181, 2, 2, '#897453');
    });
    txt(c, '4 号楼信报箱', 628, 2200, { size: 12, color: 'rgba(214,190,150,.55)', spacing: 3 });
  }

  function drawNoticeboardStatic(c) {
    fillRR(c, 964, 2224, 8, 34, 1, '#251c19'); fillRR(c, 1032, 2224, 8, 34, 1, '#251c19');
    fillRR(c, 956, 2215, 92, 30, 2, '#302520', '#6f553f', 1.5);
    c.fillStyle = '#d7ccb1'; c.fillRect(965, 2219, 28, 20); c.fillStyle = '#a7c1b9'; c.fillRect(998, 2220, 20, 12); c.fillStyle = '#d9b787'; c.fillRect(1022, 2220, 18, 17);
    c.fillStyle = 'rgba(40,30,24,.5)'; for (let i = 0; i < 3; i++) { c.fillRect(968, 2223 + i * 4, 22, 1); c.fillRect(1024, 2224 + i * 4, 14, 1); }
    ellipse(c, 979, 2221, 2, 2, '#b14b44'); ellipse(c, 1008, 2222, 2, 2, '#b14b44'); ellipse(c, 1031, 2222, 2, 2, '#b14b44');
  }

  function drawHomePlaygroundStatic(c) {
    // 秋千架
    c.save();
    c.strokeStyle = '#6e3a35'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(563, 2410); c.lineTo(576, 2360); c.lineTo(589, 2410); c.stroke();
    c.beginPath(); c.moveTo(633, 2410); c.lineTo(646, 2360); c.lineTo(659, 2410); c.stroke();
    c.beginPath(); c.moveTo(560, 2360); c.lineTo(662, 2360); c.stroke();
    c.strokeStyle = 'rgba(230,180,150,.2)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(560, 2358); c.lineTo(662, 2358); c.stroke();
    c.restore();
    // 滑梯
    c.save();
    c.fillStyle = '#34424e'; c.fillRect(854, 2474, 8, 52); c.fillRect(884, 2474, 8, 52);
    for (let i = 0; i < 4; i++) { c.fillStyle = '#6a4e39'; c.fillRect(830, 2480 + i * 11, 26, 5); }
    fillRR(c, 856, 2468, 42, 9, 2, '#8e3e3b', '#261111', 1.3);
    c.strokeStyle = '#b14e48'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(896, 2474); c.quadraticCurveTo(930, 2478, 936, 2522); c.stroke();
    c.strokeStyle = 'rgba(255,200,170,.22)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(896, 2471); c.quadraticCurveTo(929, 2475, 932, 2518); c.stroke();
    c.restore();
    // 木马/弹簧摇摇乐
    c.save(); c.translate(742, 2502);
    ellipse(c, 0, 12, 28, 7, 'rgba(0,0,0,.3)');
    c.strokeStyle = '#4d5860'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 10); c.quadraticCurveTo(-4, 2, 0, -5); c.stroke();
    ellipse(c, 0, -14, 19, 11, '#8f5646', '#2a1512', 1.5); ellipse(c, 15, -23, 9, 8, '#a96b54', '#2a1512', 1.5);
    line(c, 20, -22, 27, -17, '#c9b28e', 3); ellipse(c, 16, -25, 1.7, 1.7, '#f1dca8');
    c.restore();
    // 长椅
    drawBench(c, 305, 2340, 110, 24);
  }

  function drawBench(c, x, y, w, h) {
    c.save();
    fillRR(c, x + 3, y + 5, w, h, 3, 'rgba(0,0,0,.32)');
    fillRR(c, x, y, w, h, 3, '#3a2b24', '#120c0a', 1.5);
    c.fillStyle = '#5d4333'; for (let i = 0; i < 3; i++) c.fillRect(x + 5, y + 4 + i * 6, w - 10, 3);
    c.fillStyle = '#202a32'; c.fillRect(x + 8, y - 3, 5, h + 6); c.fillRect(x + w - 13, y - 3, 5, h + 6);
    c.restore();
  }

  function drawConsoleStatic(c) {
    const x = 2528, y = 666, w = 46, h = 34;
    c.save(); fillRR(c, x + 3, y + 5, w, h, 3, 'rgba(0,0,0,.4)');
    fillRR(c, x, y, w, h, 3, '#303c47', '#0a1016', 1.6);
    fillRR(c, x + 5, y + 4, 24, 12, 1.5, '#071114', 'rgba(127,208,192,.4)', 1);
    txt(c, '♪', x + 17, y + 10.5, { size: 10, color: '#7fd0c0' });
    fillRR(c, x + 33, y + 5, 8, 8, 2, '#b24b47'); fillRR(c, x + 33, y + 16, 8, 8, 2, '#b59356');
    c.strokeStyle = '#778995'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + 6, y + 29); c.lineTo(x + 39, y + 29); c.stroke();
    ellipse(c, x + 39, y + 29, 4, 4, '#b85b4e', '#2d1614', 1);
    txt(c, '八音盒控制台', x + w / 2, y + h + 11, { size: 9, color: 'rgba(220,200,165,.5)', spacing: 1.5 });
    c.restore();
  }

  function drawTicketBoothStatic(c) {
    const x = 2640, y = 1070, w = 112, h = 86;
    fillRR(c, x + 4, y + 5, w, h, 3, 'rgba(0,0,0,.4)');
    fillRR(c, x, y, w, h, 3, '#242c37', '#090d13', 1.8);
    fillRR(c, x - 5, y - 6, w + 10, 16, 3, '#3e2a2d', '#160c0e', 1.5);
    txt(c, '售票处', x + w / 2, y + 5, { size: 10, color: '#e3c99e', font: SERIF, spacing: 2 });
    fillRR(c, x + 12, y + 22, 42, 34, 2, '#0a1117', 'rgba(205,178,128,.35)', 1.2);
    c.fillStyle = 'rgba(214,170,108,.22)'; c.fillRect(x + 15, y + 25, 36, 28); c.fillStyle = 'rgba(8,12,18,.5)'; c.fillRect(x + 31, y + 25, 3, 28);
    fillRR(c, x + 66, y + 22, 32, 54, 2, '#131b25', 'rgba(170,188,200,.16)', 1);
    txt(c, '今日', x + 45, y + 66, { size: 9, color: 'rgba(215,200,175,.5)', spacing: 2 });
    txt(c, '暂停营业', x + 45, y + 78, { size: 9, color: 'rgba(215,200,175,.42)', spacing: 1.5 });
    c.restore();
  }

  function drawGuardBoothStatic(c) {
    const x = 250, y = 2580, w = 120, h = 100;
    fillRR(c, x + 5, y + 6, w, h, 3, 'rgba(0,0,0,.4)');
    fillRR(c, x, y, w, 28, 3, '#263340', '#080d13', 1.8);
    c.fillStyle = '#2f2e39'; c.fillRect(x + 3, y + 26, w - 6, h - 28);
    fillRR(c, x + 14, y + 44, 52, 34, 2, '#091117', '#45525c', 1.3);
    c.fillStyle = 'rgba(230,184,110,.45)'; c.fillRect(x + 17, y + 47, 46, 28); c.fillStyle = 'rgba(8,13,18,.5)'; c.fillRect(x + 38, y + 47, 3, 28);
    fillRR(c, x + 78, y + 44, 28, 52, 2, '#1e2833', '#0b1016', 1.2);
    fillRR(c, x + 8, y + 4, w - 16, 17, 2, 'rgba(8,13,20,.9)', 'rgba(200,178,135,.35)', 1);
    txt(c, '门 卫', x + w / 2, y + 12.5, { size: 12, color: '#dec9a5', font: SERIF });
    pushWin('overworld', { x: x + 17, y: y + 47, w: 46, h: 28, type: 'win', color: '#e8b673', lit: true, phase: 2.1 });
  }

  function drawOverworldProps(c) {
    // 围栏
    [[140, 160, 1240, 16], [140, 160, 16, 1080], [1364, 160, 16, 1080], [140, 1224, 552, 16], [868, 1224, 512, 16],
    [1760, 160, 1080, 16], [1760, 160, 16, 1080], [2824, 160, 16, 1080], [1760, 1224, 380, 16], [2440, 1224, 400, 16]].forEach(f => drawFence(c, f[0], f[1], f[2], f[3], 'iron'));
    [[3180, 1760, 920, 14], [3180, 2726, 920, 14], [4086, 1760, 14, 994], [3180, 1760, 14, 440], [3180, 2380, 14, 360]].forEach(f => drawFence(c, f[0], f[1], f[2], f[3], 'mesh'));
    drawGatePost(c, 678, 1206, '#3c4955', '#f0c47e'); drawGatePost(c, 868, 1206, '#3c4955', '#f0c47e');
    drawGatePost(c, 2124, 1206, '#4b3a44', '#f0a8a8'); drawGatePost(c, 2440, 1206, '#4b3a44', '#f0a8a8');
    drawGatePost(c, 3172, 2180, '#4a3a3d', '#e3655f'); drawGatePost(c, 3172, 2380, '#4a3a3d', '#e3655f');
    // 门楼横幅
    fillRR(c, 2128, 1158, 328, 36, 3, '#17141d', 'rgba(218,150,160,.55)', 1.8);
    txt(c, '童 梦 游 乐 园', 2292, 1176, { size: 22, weight: 600, color: '#e9c6ce', font: SERIF, spacing: 3 });
    [2134, 2442].forEach(px => { c.fillStyle = '#33262f'; c.fillRect(px, 1150, 8, 60); });
    // 小区休闲区
    drawHomePlaygroundStatic(c);
    drawMailWallStatic(c);
    drawNoticeboardStatic(c);
    drawGuardBoothStatic(c);
    drawBench(c, 1980, 842, 140, 26);
    // 昨日音像旧电视与海报
    fillRR(c, 2210, 2510, 52, 40, 2, '#3a2e2a', '#120d0c', 1.5);
    fillRR(c, 2216, 2516, 40, 26, 1, '#0b1a22', 'rgba(123,158,201,.45)', 1.2);
    c.fillStyle = 'rgba(120,170,200,.28)'; c.beginPath(); c.moveTo(2220, 2536); c.lineTo(2238, 2520); c.lineTo(2250, 2538); c.closePath(); c.fill();
    // 建筑
    drawApartment(c, { x: 180, y: 1840, w: 240, h: 320, label: '1号楼', entranceX: 300, seed: 3, accent: '#c9a475' });
    drawApartment(c, { x: 1000, y: 1850, w: 330, h: 310, label: '2号楼', entranceX: 1165, seed: 5, accent: '#c9a475' });
    drawApartment(c, { x: 180, y: 2270, w: 250, h: 310, label: '3号楼', entranceX: 305, seed: 7, accent: '#c9a475' });
    drawApartment(c, { x: 470, y: 1860, w: 460, h: 280, label: '4号楼', entranceX: 860, seed: 11, primary: true, accent: '#e0b573' });
    drawApartment(c, { x: 1000, y: 2270, w: 320, h: 330, label: '5号楼', entranceX: 1160, seed: 13, accent: '#c9a475' });
    drawShop(c, { x: 1790, y: 1840, w: 320, h: 310, name: '暖灯便利店', sub: '24H · 热食 · 关东煮', entranceX: 1950, color: '#e6ad61', color2: '#ffe1a8', kind: 'store', seed: 21 });
    drawShop(c, { x: 2190, y: 1840, w: 320, h: 310, name: '仁和诊所', sub: '夜间发热门诊 · 请登记', entranceX: 2350, color: '#7bc9b5', color2: '#c7f2e6', kind: 'clinic', seed: 22 });
    drawShop(c, { x: 1790, y: 2260, w: 320, h: 250, name: '乖乖宠物店', sub: '寄养 · 领养 · 等待', entranceX: 1950, color: '#de95b6', color2: '#ffd9e8', kind: 'pet', seed: 23 });
    drawShop(c, { x: 2190, y: 2260, w: 320, h: 250, name: '昨日音像', sub: '只播放昨天', entranceX: 2350, color: '#7fa2c9', color2: '#c2dcf7', kind: 'video', seed: 24 });
    drawSchoolBuilding(c);
    drawFactoryBuilding(c);
    // 烟囱
    c.save();
    const sx = 3860, sy = 1780, sw = 64, sh = 170;
    fillRR(c, sx + 5, sy + 12, sw, sh, 4, 'rgba(0,0,0,.35)');
    const sg = c.createLinearGradient(sx, sy, sx + sw, sy); sg.addColorStop(0, '#463a3d'); sg.addColorStop(0.5, '#2f2529'); sg.addColorStop(1, '#1a1417');
    fillRR(c, sx, sy, sw, sh, 4, sg, '#080608', 2);
    for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? 'rgba(174,70,64,.35)' : 'rgba(205,190,170,.22)'; c.fillRect(sx + 3, sy + 18 + i * 28, sw - 6, 5); }
    fillRR(c, sx - 5, sy - 4, sw + 10, 12, 3, '#3c3033', '#0b0809', 1.6);
    ellipse(c, sx + sw / 2, sy - 4, 24, 5, '#080608');
    c.restore();
    // 游乐园控制台/售票亭
    drawConsoleStatic(c);
    drawTicketBoothStatic(c);
    // 树
    D.TREES.forEach((t, i) => drawTree(c, t.x, t.y, t.s, t.v, i + 1));
    // 路灯
    const lamps = [[460, 2210, '#f2c078'], [940, 2270, '#f2c078'], [690, 2625, '#f2c078'], [1210, 2400, '#f2c078'],
      [1760, 2180, '#eeb16c'], [2140, 2180, '#eeb16c'], [2560, 2180, '#eeb16c'], [1760, 2480, '#eeb16c'], [2600, 2390, '#eeb16c'],
      [690, 1160, '#c1d9d6'], [870, 1160, '#c1d9d6'], [330, 900, '#c1d9d6'], [1100, 790, '#c1d9d6'],
      [2160, 1130, '#f0b0bd'], [2460, 1080, '#f0b0bd'], [2000, 540, '#f0b0bd'], [2580, 480, '#f0b0bd'],
      [3235, 2150, '#e36a5d'], [3235, 2420, '#e36a5d'], [3780, 2495, '#e36a5d'], [3990, 2380, '#e36a5d']];
    lamps.forEach(l => drawLampStatic(c, l[0], l[1], l[2]));
    // 电话亭
    [[955, 2440, '#b94c49'], [2700, 2288, '#b4534b'], [1190, 1140, '#4e7d80'], [2520, 1180, '#9c4c5e'], [4010, 2685, '#9e413e']].forEach(p => drawPhoneStatic(c, p[0], p[1], p[2]));
    // 街道路牌 & 细节
    fillRR(c, 1890, 1784, 120, 28, 2, '#111a22', 'rgba(223,181,115,.3)', 1.2);
    txt(c, '晚 灯 街', 1950, 1798, { size: 13, color: '#d7be91', font: SERIF, spacing: 2 });
    // 游乐园彩旗绳（连接入口到内部）
    c.save(); c.strokeStyle = 'rgba(214,190,160,.22)'; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(2132, 1158); c.quadraticCurveTo(2290, 1120, 2448, 1158); c.stroke();
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; const px = 2132 + (2448 - 2132) * t, py = 1158 - 4 * 38 * t * (1 - t); c.fillStyle = ['#a54c52', '#d3b279', '#688f9d'][i % 3]; c.beginPath(); c.moveTo(px - 6, py); c.lineTo(px + 6, py); c.lineTo(px, py + 13); c.closePath(); c.fill(); }
    c.restore();
    // 垃圾桶、木箱等小物
    [[1746, 2400], [2626, 2180], [1020, 2634], [3720, 2510]].forEach(([bx, by], i) => {
      fillRR(c, bx, by, 30, 34, 3, i % 2 ? '#2f3b40' : '#3a332e', '#0b0f12', 1.5);
      fillRR(c, bx - 2, by - 4, 34, 7, 2, '#4a3c32', '#0e0b09', 1.2);
      c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(bx + 4, by + 10, 22, 2);
    });
  }

  function drawOverworldStatic(c) {
    // 夜色底与地表噪声
    c.fillStyle = '#070d10'; c.fillRect(0, 0, WW, WH);
    for (let gy = 0; gy < WH; gy += 48) {
      for (let gx = 0; gx < WW; gx += 48) {
        const h = hash(gx * 0.137, gy * 0.193);
        c.fillStyle = h > 0.5 ? `rgba(28,52,46,${0.04 + h * 0.055})` : `rgba(0,0,0,${0.05 + h * 0.07})`;
        c.fillRect(gx, gy, 48, 48);
        if (hash(gx + 3, gy + 7) > 0.74) {
          const px = gx + hash(gx, gy + 2) * 40, py = gy + hash(gx + 7, gy) * 40;
          c.strokeStyle = 'rgba(86,122,99,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(px, py); c.lineTo(px + 2, py - 6); c.moveTo(px + 4, py); c.lineTo(px + 7, py - 4); c.stroke();
        }
      }
    }
    drawZoneGrounds(c);
    drawRoads(c);
    drawAllPaths(c);
    drawOverworldProps(c);
    // 世界边缘暗角
    const eg = c.createLinearGradient(0, 0, 160, 0); eg.addColorStop(0, 'rgba(2,5,8,.85)'); eg.addColorStop(1, 'rgba(2,5,8,0)');
    c.fillStyle = eg; c.fillRect(0, 0, 160, WH);
    c.save(); c.translate(WW, 0); c.scale(-1, 1); c.fillStyle = eg; c.fillRect(0, 0, 160, WH); c.restore();
    const ev = c.createLinearGradient(0, 0, 0, 140); ev.addColorStop(0, 'rgba(2,5,8,.8)'); ev.addColorStop(1, 'rgba(2,5,8,0)');
    c.fillStyle = ev; c.fillRect(0, 0, WW, 140);
    c.save(); c.translate(0, WH); c.scale(1, -1); c.fillStyle = ev; c.fillRect(0, 0, WW, 140); c.restore();
  }

  // ---------------- 构建与导出 ----------------
  let built = false;
  function registerInterior(id, fn) { interiorDrawers[id] = fn; }
  function buildAll() {
    if (built) return;
    built = true;
    caches.overworld = mk(WW, WH);
    drawOverworldStatic(caches.overworld.getContext('2d'));
    Object.keys(interiorDrawers).forEach(id => {
      const m = D.MAPS[id];
      const cv = mk(m.w, m.h);
      interiorDrawers[id](cv.getContext('2d'));
      caches[id] = cv;
    });
  }

  window.GameRenderCore = {
    W, H, WW, WH, TAU, SERIF, SANS, caches, dynWin,
    mk, hash, rng, clamp, rr, fillRR, strokeRR, rgba, mix, txt, line, ellipse, glow, drawPath, drawPuddle, pushWin,
    drawTank, drawAC, drawApartment, drawShop, drawSchoolBuilding, drawFactoryBuilding, drawTree, drawLampStatic, drawPhoneStatic, drawFence,
    drawGatePost, drawBench, drawInsideRoomBase: null,
    drawGrid: gridLines,
    registerInterior, buildAll,
    isBuilt: () => built
  };
})();
